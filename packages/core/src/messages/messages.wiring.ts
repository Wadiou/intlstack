import type { Behaviour } from "../config/config.types.ts";
import { createDateFormat, createTimeFormat } from "../formats/date.ts";
import { createNumberFormat } from "../formats/number.ts";
import { createPluralSelect } from "../formats/plural.ts";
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
} from "./translator/translator.types.ts";

/** Only a message with one of these needs to be parsed. */
const syntax = /[{']/u;
/** The same, when tags are read. */
const richSyntax = /[{'<]/u;

/**
 * The writers of each config, by locale.
 *
 * An app has one config and makes a translator for every request, so what was parsed and built is kept with
 * the config, and freed with it.
 */
const writers = new WeakMap<object, Map<string, MessageWriter>>();

/**
 * Creates a parser that keeps what it parsed.
 *
 * @param tags - Whether it reads tags
 * @returns The parser
 */
function createParser(
	tags: boolean,
): (message: string) => readonly MessageNode[] {
	const parsed = new Map<string, readonly MessageNode[]>();
	return (message) => {
		let nodes = parsed.get(message);
		if (!nodes) {
			nodes = parseMessage(message, { tags });
			parsed.set(message, nodes);
		}
		return nodes;
	};
}

/**
 * Joins the parser and the formats into a writer for the messages of one locale.
 *
 * @internal
 * @param locale - Locale whose plurals, numbers and dates are used
 * @param options - Styles of the app and time zone
 * @returns The writer
 */
export function createMessageWriter(
	locale: string,
	options: Partial<Pick<Behaviour, "formats" | "timeZone">> = {},
): MessageWriter {
	const { formats = {}, timeZone } = options;
	const messageFormats: MessageFormats = {
		number: createNumberFormat(locale, formats.number),
		date: createDateFormat(locale, { timeZone, styles: formats.date }),
		time: createTimeFormat(locale, { timeZone, styles: formats.time }),
		plural: createPluralSelect(locale),
	};
	const parse = createParser(false);
	const parseRich = createParser(true);

	return {
		write: (message, values) =>
			syntax.test(message)
				? formatMessage(parse(message), values, messageFormats)
				: message,
		writeRich: (message, values) =>
			richSyntax.test(message)
				? formatRich(parseRich(message), values, messageFormats)
				: [message],
	};
}

/**
 * Finds the writer of a locale, or makes it the first time.
 *
 * @param config - Config of the app
 * @param locale - One of its locales
 * @returns The writer
 */
function writerOf(
	config: Pick<Behaviour, "formats" | "timeZone">,
	locale: string,
): MessageWriter {
	let byLocale = writers.get(config);
	if (!byLocale) {
		byLocale = new Map();
		writers.set(config, byLocale);
	}
	let writer = byLocale.get(locale);
	if (!writer) {
		writer = createMessageWriter(locale, config);
		byLocale.set(locale, writer);
	}
	return writer;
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
 * const messages = {
 * 	en: { cart: "{count, plural, one {# item} other {# items}}" },
 * };
 * const t = createTranslator({ config, locale: "en", messages });
 *
 * t("cart", { count: 3 }); // => "3 items"
 * t.has("basket"); // => false
 * ```
 *
 * @param options - Config, locale of the reader, loaded messages, and a group to look in
 * @returns The function. Its keys are typed by the messages of the default locale
 */
export function createTranslator<
	L extends string,
	D extends L,
	M extends LoadedMessages<L>,
	const Group extends MessageGroup<DefaultMessages<D, M>> = never,
>(
	options: TranslatorOptions<L, D, M, Group>,
): Translate<MessageKey<MessagesIn<DefaultMessages<D, M>, Group>>> {
	const { config, locale, messages, namespace } = options;
	return createTranslate({
		locale,
		chain: fallbackChain<L>(config, locale),
		messages,
		namespace,
		writerOf: (candidate) => writerOf(config, candidate),
		onError: config.onError,
		onMissing: config.onMissing,
	});
}
