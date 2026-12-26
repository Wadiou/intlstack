import { perLocale } from "../config/per-locale.ts";
import { readerTimeZone } from "../config/reader-time-zone.ts";
import {
	createDateFormat,
	createDateRangeFormat,
	createTimeFormat,
	joinRange,
} from "../formats/date.ts";
import { createListFormat } from "../formats/list.ts";
import { createNumberFormat } from "../formats/number.ts";
import {
	createRelativeTimeFormat,
	toRelativeTime,
} from "../formats/relative-time.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import { memoize } from "../utils/memoize.ts";
import { safe } from "../utils/safe.ts";
import type {
	ExtraFormats,
	Formatter,
	FormatterOptions,
	LocaleFormats,
} from "./formatter.types.ts";

/** Gives what is kept for each time zone. */
type PerTimeZone<Made> = (timeZone: string | undefined) => Made;

/**
 * Gives the formats a message can use, with the styles of the app, for each time zone.
 *
 * **Example** (A German number, without styles or time zone)
 *
 * ```ts
 * const { number } = localeFormats({}, "de")(undefined);
 *
 * number(1234.5); // => "1.234,5"
 * ```
 *
 * @internal
 */
export const localeFormats = /* @__PURE__ */ perLocale<
	PerTimeZone<LocaleFormats>
>(({ formats = {} }, locale) => {
	// The same in every time zone, so it is made once.
	const number = createNumberFormat(locale, formats.number);

	return memoize((timeZone) => ({
		number,
		date: createDateFormat(locale, { timeZone, styles: formats.date }),
		time: createTimeFormat(locale, { timeZone, styles: formats.time }),
	}));
});

/** Gives the other formats. They are apart, so an app that only shows messages does not load them. */
const extraFormats = /* @__PURE__ */ perLocale<PerTimeZone<ExtraFormats>>(
	({ formats = {} }, locale) => {
		// The same in every time zone, so they are made once.
		const list = createListFormat(locale, formats.list);
		const relativeTime = createRelativeTimeFormat(locale, formats.relativeTime);

		return memoize((timeZone) => ({
			list,
			relativeTime,
			dateRange: createDateRangeFormat(locale, {
				timeZone,
				styles: formats.date,
			}),
		}));
	},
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
 * @param options - Config, and the locale and time zone of the reader
 * @returns The functions. The names of the styles are typed by the config
 */
export function createFormatter<AppFormats extends Formats>(
	options: FormatterOptions<AppFormats>,
): Formatter<AppFormats> {
	const { config, locale } = options;

	// The closest locale that the app has: "de-AT" => "de"
	const [best = config.defaultLocale] = fallbackChain(config, locale);

	// The one of the reader, or the one of the config.
	const timeZone = readerTimeZone(config, options);

	// Both are kept with the config, so they are only built once.
	const formats = localeFormats(config, best)(timeZone);
	const extra = extraFormats(config, best)(timeZone);

	const reader = { locale, hooks: { error: config.onError } };

	return {
		number: (value, style) =>
			safe({
				...reader,
				name: "number",
				run: () => formats.number(value, style),
				fallback: () => String(value),
			}),

		date: (value, style) =>
			safe({
				...reader,
				name: "date",
				run: () => formats.date(value, style),
				fallback: () => String(value),
			}),

		time: (value, style) =>
			safe({
				...reader,
				name: "time",
				run: () => formats.time(value, style),
				fallback: () => String(value),
			}),

		dateRange: (start, end, style) =>
			safe({
				...reader,
				name: "dateRange",
				run: () => extra.dateRange([start, end], style),
				fallback: () => joinRange([start, end], String),
			}),

		list: (items, style) =>
			safe({
				...reader,
				name: "list",
				run: () => extra.list(items, style),
				fallback: () => items.join(", "),
			}),

		relativeTime: (day, now, style) =>
			safe({
				...reader,
				name: "relativeTime",
				// Three days before `now` => { count: -3, unit: "day" } => "3 days ago"
				run: () =>
					extra.relativeTime(toRelativeTime(Number(day) - Number(now)), style),
				fallback: () => String(day),
			}),
	};
}
