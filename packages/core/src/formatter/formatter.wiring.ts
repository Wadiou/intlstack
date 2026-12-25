import { perLocale } from "../config/per-locale.ts";
import { createDateFormat, createTimeFormat } from "../formats/date.ts";
import type { Formats } from "../formats/formats.types.ts";
import { createListFormat } from "../formats/list.ts";
import { createNumberFormat } from "../formats/number.ts";
import {
	createRelativeTimeFormat,
	toRelativeTime,
} from "../formats/relative-time.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import { formatSafely } from "./format-safely.ts";
import type {
	ExtraFormats,
	Formatter,
	FormatterOptions,
	LocaleFormats,
} from "./formatter.types.ts";

/**
 * Gives the formats a message can use, with the styles of the app.
 *
 * @internal
 */
export const localeFormats = /* @__PURE__ */ perLocale<LocaleFormats>(
	(config, locale) => {
		const { formats = {}, timeZone } = config;
		return {
			number: createNumberFormat(locale, formats.number),
			date: createDateFormat(locale, { timeZone, styles: formats.date }),
			time: createTimeFormat(locale, { timeZone, styles: formats.time }),
		};
	},
);

/** Gives the other formats. They are apart, so an app that only shows messages does not load them. */
const extraFormats = /* @__PURE__ */ perLocale<ExtraFormats>(
	({ formats = {} }, locale) => ({
		list: createListFormat(locale, formats.list),
		relativeTime: createRelativeTimeFormat(locale, formats.relativeTime),
	}),
);

/**
 * Creates the functions that write numbers, dates, times and lists outside a message, such as in a table.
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
 * format.list(["a", "b"]); // => "a und b"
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
	const formats = localeFormats(config, best);
	const extra = extraFormats(config, best);
	const { onError } = config;
	return {
		number: formatSafely(formats.number, { kind: "number", locale, onError }),
		date: formatSafely(formats.date, { kind: "date", locale, onError }),
		time: formatSafely(formats.time, { kind: "time", locale, onError }),
		list: formatSafely(extra.list, { kind: "list", locale, onError }, (items) =>
			items.join(", "),
		),
		relativeTime: (day, now, style) =>
			formatSafely(
				extra.relativeTime,
				{ kind: "relativeTime", locale, onError },
				() => String(day),
			)(toRelativeTime(Number(day) - Number(now)), style),
	};
}
