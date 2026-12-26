import type { Behaviour } from "../../config/config.types.ts";
import { asIntlstackError } from "../../core/errors/as-intlstack-error.ts";
import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { findMessage } from "../catalogs/find-message.ts";
import type { RichValues, Values } from "../formatting/formatting.types.ts";
import type {
	LoadedMessages,
	MessageWriter,
	Translate,
} from "./translator.types.ts";

/** What the translate function works with. */
type TranslateParts<Locale extends string> = Pick<
	Behaviour,
	"onError" | "onMissing"
> & {
	/** Locale of the reader, which is named in reports. */
	readonly locale: string;
	/** Locales to look in, best first. */
	readonly chain: readonly Locale[];
	/** The messages of the app. A locale can be absent. */
	readonly messages: LoadedMessages<Locale>;
	/** A group to look in, or nothing for all messages. */
	readonly namespace?: string | undefined;
	/** Gives the writer of a locale. */
	readonly writerOf: (locale: Locale) => MessageWriter;
};

/**
 * Creates the function that gives the text of a key.
 *
 * **Details**
 *
 * The text comes from the first locale that has it, and is written with the plurals, numbers and dates of
 * that same locale. A problem never throws: it goes to `onError`, and `onMissing` gives the text to show.
 *
 * **Example** (A text that is only there in English)
 *
 * ```ts
 * const t = createTranslate<"en" | "fr", "title">({
 * 	locale: "fr",
 * 	chain: ["fr", "en"],
 * 	messages: { en: { title: "Shop" }, fr: {} },
 * 	writerOf: (locale) => createMessageWriters(locale)(undefined),
 * 	onError: () => {},
 * 	onMissing: ({ key }) => `[${key}]`,
 * });
 *
 * t("title"); // => "Shop"
 * ```
 *
 * @internal
 * @param parts - What it works with
 * @returns The function, with `has` and `rich`
 */
export function createTranslate<Locale extends string, Key extends string>(
	parts: TranslateParts<Locale>,
): Translate<Key> {
	const { locale, chain, messages, namespace, writerOf } = parts;

	// "items" => "cart.items", when the namespace is "cart"
	const pathOf = (key: string) =>
		namespace === undefined ? key : `${namespace}.${key}`;

	// The first locale of the chain that has it: { locale: "en", message: "Shop" }
	const find = (path: string) => {
		for (const candidate of chain) {
			const known: LoadedMessages<Locale>[Locale] = messages[candidate];
			const message = known && findMessage(known, path);
			if (message !== undefined) return { locale: candidate, message };
		}
	};

	// Calls `onError`, and returns the text of `onMissing`.
	const report = (path: string, problem: unknown): string => {
		const error = asIntlstackError(problem, path);

		const context = { key: path, locale };

		parts.onError(error, context);
		return parts.onMissing({ ...context, error });
	};

	// Finds a message and writes it, or gives what to show instead.
	const attempt = <Result>(
		key: string,
		write: (writer: MessageWriter, message: string) => Result,
	): Result | { readonly instead: string } => {
		const path = pathOf(key);
		const found = find(path);

		// No locale of the chain has it.
		if (!found) {
			const error = new IntlstackError("MISSING_MESSAGE", { detail: path });
			return { instead: report(path, error) };
		}

		// It can still fail, such as when a value is missing.
		try {
			return write(writerOf(found.locale), found.message);
		} catch (error) {
			return { instead: report(path, error) };
		}
	};

	// `t("title")`
	const translate = (key: Key, values: Values = {}): string => {
		const text = attempt(key, (writer, message) =>
			writer.write(message, values),
		);

		return typeof text === "string" ? text : text.instead;
	};

	// `t.has("title")`
	const has = (key: string): key is Key => find(pathOf(key)) !== undefined;

	// `t.rich("title", { b: … })`
	const rich = <T = never>(
		key: Key,
		values: RichValues<T> = {},
	): readonly (string | T)[] => {
		const written = attempt(key, (writer, message) =>
			writer.writeRich(message, values),
		);

		return "instead" in written ? [written.instead] : written;
	};

	return Object.assign(translate, { has, rich });
}
