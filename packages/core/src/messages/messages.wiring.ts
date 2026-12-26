import {
	type FormatSettings,
	perLocale,
	perTimeZone,
} from "../config/per-locale.ts";
import { readerTimeZone } from "../config/reader-time-zone.ts";
import { createPluralSelect } from "../formats/plural.ts";
import { localeFormats } from "../formatter/formatter.wiring.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import type {
	MessageGroup,
	MessageKey,
	MessagesIn,
} from "./catalogs/catalogs.types.ts";
import { formatMessage } from "./formatting/format-message.ts";
import { formatRich } from "./formatting/format-rich.ts";
import type { MessageFormats } from "./formatting/formatting.types.ts";
import { parseMessage } from "./parsing/parse-message.ts";
import type { MessageNode } from "./parsing/parsing.types.ts";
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
 * Creates a parser that keeps what it parsed.
 *
 * @param tags - Whether it reads tags
 * @returns The parser
 */
function createParser(
	tags: boolean,
): (message: string) => readonly MessageNode[] {
	// message => its parts. Parsing is slow, so each message is parsed once.
	const parsed = new Map<string, readonly MessageNode[]>();

	return (message) => {
		let nodes = parsed.get(message);

		// The first time: parses it, and keeps it.
		if (!nodes) {
			nodes = parseMessage(message, { tags });
			parsed.set(message, nodes);
		}

		return nodes;
	};
}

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
	const plural = createPluralSelect(locale);

	// Two parsers, because "<b>" is plain text for the first, and a tag for the second.
	const parse = createParser(false);
	const parseRich = createParser(true);

	return perTimeZone((timeZone) => {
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

/** Gives the writers of a locale, with what they already parsed. */
const writersOf = /* @__PURE__ */ perLocale((config, locale) =>
	createMessageWriters(locale, config),
);

/**
 * Joins everything a translator needs. The caller says what its keys are.
 *
 * **Example** (One key, which the caller names)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
 * const messages = { en: { title: "Shop" } };
 * const t = translatorFor<"en", "title">({ config, locale: "en", messages });
 *
 * t("title"); // => "Shop"
 * ```
 *
 * @internal
 * @param options - Config, locale and time zone of the reader, loaded messages, and a group to look in
 * @returns The translate function
 */
export function translatorFor<Locale extends string, Key extends string>(
	options: UntypedOptions<Locale>,
): Translate<Key> {
	const { config, locale, messages, namespace } = options;

	// The one of the reader, or the one of the config.
	const timeZone = readerTimeZone(config, options);

	return createTranslate<Locale, Key>({
		locale,
		// ["fr-CA", "fr", "en"]
		chain: fallbackChain(config, locale),
		messages,
		namespace,
		// A message found in "en" is written with the plurals of "en", not those of "fr".
		writerOf: (candidate) => writersOf(config, candidate)(timeZone),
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
	Loaded extends LoadedMessages<Locale>,
	const Group extends MessageGroup<DefaultMessages<Default, Loaded>> = never,
>(
	options: TranslatorOptions<Locale, Default, Loaded, Group>,
): Translate<MessageKey<MessagesIn<DefaultMessages<Default, Loaded>, Group>>> {
	return translatorFor(options);
}
