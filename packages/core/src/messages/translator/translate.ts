import type { Behaviour } from "../../config/config.types.ts";
import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { safe } from "../../utils/safe.ts";
import { findMessage } from "../catalogs/find-message.ts";
import type { LoadedMessages } from "../catalogs/sources.types.ts";
import type { RichValues, Values } from "../formatting/formatting.types.ts";
import { translateIn } from "./translate-in.ts";
import type { MessageWriter, Translate } from "./translator.types.ts";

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

	// The first locale of the chain that has it: { locale: "en", message: "Shop" }
	const find = (path: string) => {
		for (const candidate of chain) {
			const known: LoadedMessages<Locale>[Locale] = messages[candidate];
			const message = known && findMessage(known, path);
			if (message !== undefined) return { locale: candidate, message };
		}
	};

	// Finds a message and writes it. When it fails, `onError` is called, and the text of `onMissing` is used.
	const write = <Result>(
		key: string,
		run: (writer: MessageWriter, message: string) => Result,
		fallback: (text: string) => Result,
	): Result =>
		safe({
			name: key,
			key,
			locale,
			onError: parts.onError,
			run: () => {
				const found = find(key);
				if (!found)
					throw new IntlstackError("MISSING_MESSAGE", { detail: key });

				return run(writerOf(found.locale), found.message);
			},
			fallback: (error) => fallback(parts.onMissing({ key, locale, error })),
		});

	// `t("title")`
	const translate = (key: Key, values: Values = {}): string =>
		write(
			key,
			(writer, message) => writer.write(message, values),
			(text) => text,
		);

	// `t.has("title")`
	const has = (key: string): key is Key => find(key) !== undefined;

	// `t.rich("title", { b: … })`
	const rich = <T = never>(
		key: Key,
		values: RichValues<T> = {},
	): readonly (string | T)[] =>
		write<readonly (string | T)[]>(
			key,
			(writer, message) => writer.writeRich(message, values),
			(text) => [text],
		);

	// Raw lookup uses the same fallback and missing-key policy without parsing ICU.
	const raw = (key: Key) =>
		write(
			key,
			(_, message) => message,
			(text) => text,
		);
	return translateIn<Key>(
		Object.assign(translate, { has, rich, raw }),
		namespace,
	);
}
