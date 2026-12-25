import { perLocale } from "../config/per-locale.ts";
import { createDateFormat, createTimeFormat } from "../formats/date.ts";
import type { Formats } from "../formats/formats.types.ts";
import { createNumberFormat } from "../formats/number.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import { formatSafely } from "./format-safely.ts";
import type {
	Formatter,
	FormatterOptions,
	LocaleFormats,
} from "./formatter.types.ts";

/**
 * Gives the number, date and time formats of a locale, with the styles of the app.
 *
 * @internal
 */
export const localeFormats = perLocale<LocaleFormats>((config, locale) => {
	const { formats = {}, timeZone } = config;
	return {
		number: createNumberFormat(locale, formats.number),
		date: createDateFormat(locale, { timeZone, styles: formats.date }),
		time: createTimeFormat(locale, { timeZone, styles: formats.time }),
	};
});

/**
 * Creates the functions that write numbers, dates and times outside a message, such as in a table.
 *
 * **Details**
 *
 * The styles are those of the config, the same that messages use. A locale the app does not have is replaced by
 * its parent language, or by the default locale. The functions never throw: a problem goes to `onError`, and
 * the plain value is shown.
 *
 * **Example** (A price in German)
 *
 * ```ts
 * const config = defineConfig({
 * 	locales: ["en", "de"],
 * 	defaultLocale: "en",
 * 	formats: { number: { money: { style: "currency", currency: "EUR" } } },
 * });
 * const format = createFormatter({ config, locale: "de" });
 *
 * format.number(5, "money"); // => "5,00 €"
 * format.number(1234.5); // => "1.234,5"
 * ```
 *
 * @param options - Config and locale of the reader
 * @returns The functions. The names of the styles are typed by the config
 */
export function createFormatter<F extends Formats>(
	options: FormatterOptions<F>,
): Formatter<F> {
	const { config, locale } = options;
	const [best = config.defaultLocale] = fallbackChain(config, locale);
	const { number, date, time } = localeFormats(config, best);
	const { onError } = config;
	return {
		number: formatSafely(number, { kind: "number", locale, onError }),
		date: formatSafely(date, { kind: "date", locale, onError }),
		time: formatSafely(time, { kind: "time", locale, onError }),
	};
}
