import { type FormatSettings, perLocale } from "../config/per-locale.ts";
import { readerTimeZone } from "../config/reader-time-zone.ts";
import { createPluralSelect } from "../formats/plural.ts";
import { localeFormats } from "../formatter/formatter.wiring.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import { memoize } from "../utils/memoize.ts";
import type {
	MessageGroup,
	MessageKey,
	MessagesIn,
} from "./catalogs/catalogs.types.ts";
import { formatMessage } from "./formatting/format-message.ts";
import { formatRich } from "./formatting/format-rich.ts";
import type { MessageFormats } from "./formatting/formatting.types.ts";
import { parseMessage } from "./parsing/parse-message.ts";
import { createTranslate } from "./translator/translate.ts";
import type {
	DefaultMessages,
	LoadedMessages,
	MessageWriter,
	Translate,
	TranslatorOptions,
	UntypedOptions,
} from "./translator/translator.types.ts";

/** Only a message with one of these needs to be parsed. */
const syntax = /[{']/u;
/** The same, when tags are read. */
const richSyntax = /[{'<]/u;

/**
 * Joins the parser and the formats into writers for the messages of one locale.
 *
 * **Details**
 *
 * What was parsed is shared by all time zones, because only the dates depend on them.
 *
 * **Example** (A plural in English)
 *
 * ```ts
 * const writer = createMessageWriters("en")("Europe/Paris");
 *
 * writer.write("{n, plural, one {# item} other {# items}}", { n: 3 }); // => "3 items"
 * ```
 *
 * @internal
 * @param locale - Locale whose plurals, numbers and dates are used
 * @param options - Styles of the app
 * @returns The function that gives the writer of a time zone
 */
export function createMessageWriters(
	locale: string,
	options: FormatSettings = {},
): (timeZone: string | undefined) => MessageWriter {
	const formatsOf = localeFormats(options, locale);
	const plural = pluralOf(options, locale);

	// Parsing is slow, so each message is parsed once. There are two parsers: "<b>" is plain text for the first, and a
	// tag for the second.
	const parse = memoize((message: string) => parseMessage(message));
	const parseRich = memoize((message: string) =>
		parseMessage(message, { tags: true }),
	);

	return memoize((timeZone) => {
		const messageFormats: MessageFormats = { ...formatsOf(timeZone), plural };

		return {
			// Without "{" or an apostrophe, there is nothing to parse: "Shop" => "Shop"
			write: (message, values) =>
				syntax.test(message)
					? formatMessage(parse(message), values, messageFormats)
					: message,

			// The same, but "<" counts too.
			writeRich: (message, values) =>
				richSyntax.test(message)
					? formatRich(parseRich(message), values, messageFormats)
					: [message],
		};
	});
}

const pluralOf = /* @__PURE__ */ perLocale((_, locale) =>
	createPluralSelect(locale),
);

// A server config can outlive thousands of catalogs. Only live source trees own parsed text.
const writersOf = /* @__PURE__ */ perLocale((config, locale) => {
	const sources = new WeakMap<
		object,
		ReturnType<typeof createMessageWriters>
	>();
	return (source: object) => {
		let writers = sources.get(source);
		if (!writers) {
			writers = createMessageWriters(locale, config);
			sources.set(source, writers);
		}

		return writers;
	};
});

/**
 * Joins everything a translator needs. The caller says what its keys are.
 *
 * **Example** (One key, which the caller names)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
 * const messages = { en: { title: "Shop" } };
 * const t = translatorFor<"en", "title">({ config, locale: "en", messages }, ["en"], undefined);
 *
 * t("title"); // => "Shop"
 * ```
 *
 * @internal
 * @param options - Config, locale, loaded messages and optional namespace
 * @param chain - Reuse the fallback order used to load the messages
 * @param timeZone - Validated time zone of this reader
 * @returns The translate function
 */
export function translatorFor<Locale extends string, Key extends string>(
	options: UntypedOptions<Locale>,
	chain: readonly Locale[],
	timeZone: string | undefined,
): Translate<Key> {
	const { config, locale, messages, namespace } = options;
	return createTranslate<Locale, Key>({
		locale,
		chain,
		messages,
		namespace,
		// A fallback message follows the plural rules of the language it was written in.
		writerOf: (candidate) =>
			writersOf(config, candidate)(messages[candidate] ?? messages)(timeZone),
		onError: options.onError ?? config.onError,
		onMissing: config.onMissing,
	});
}

/**
 * Creates the function that gives the texts of an app in one language.
 *
 * **Details**
 *
 * A missing text comes from the `fallback` of the locale, its parent language, or the default locale. The
 * function never throws. Problems go to `onError`, and `onMissing` gives the text to show instead.
 *
 * It keeps nothing about the reader, so make one for each request on a server.
 *
 * **Example** (A cart in English)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
 * const messages = {
 * 	en: { cart: "{count, plural, one {# item} other {# items}}" },
 * };
 * const t = createTranslator({ config, locale: "en", messages });
 *
 * t("cart", { count: 3 }); // => "3 items"
 * t.has("basket"); // => false
 * ```
 *
 * @param options - Config, locale and time zone of the reader, loaded messages, and a group to look in
 * @returns The function. Its keys are typed by the messages of the default locale
 */
export function createTranslator<
	Locale extends string,
	Default extends Locale,
	const Loaded extends LoadedMessages<Locale>,
	const Group extends MessageGroup<DefaultMessages<Default, Loaded>> = never,
>(
	options: TranslatorOptions<Locale, Default, Loaded, Group>,
): Translate<
	MessageKey<MessagesIn<DefaultMessages<Default, Loaded>, Group>>,
	MessagesIn<DefaultMessages<Default, Loaded>, Group>
> {
	const { config, locale } = options;
	return translatorFor(
		options,
		fallbackChain(config, locale),
		readerTimeZone(config, options),
	);
}
