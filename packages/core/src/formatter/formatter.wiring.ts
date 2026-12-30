import { perLocale } from "../config/per-locale.ts";
import { readerTimeZone } from "../config/reader-time-zone.ts";
import { createDateFormat, createTimeFormat } from "../formats/date.ts";
import { createDisplayNameFormat } from "../formats/display-name.ts";
import { formatDuration } from "../formats/duration.ts";
import type { StyledFormat, WithParts } from "../formats/formats.types.ts";
import { createListFormat } from "../formats/list.ts";
import { createNumberFormat } from "../formats/number.ts";
import {
	createRelativeTimeFormat,
	toRelativeTime,
} from "../formats/relative-time.ts";
import type { Formats, RelativeTime } from "../formats/styles.types.ts";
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

const joinList = (items: readonly string[]) => items.join(", ");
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
const extraFormats = /* @__PURE__ */ perLocale<ExtraFormats>(
	({ formats = {} }, locale) => ({
		displayName: createDisplayNameFormat(locale, formats.displayName),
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
	const extra = extraFormats(config, best);

	const reader = { locale, hooks: { error: config.onError } };

	// Keep the same failure behavior for presets and one-off options.
	const wrap =
		<Value, Options>(
			name: string,
			format: StyledFormat<Value, Options>,
			fallback: (value: Value) => string = String,
		): StyledFormat<Value, Options> =>
		(value, style, overrides) =>
			safe({
				...reader,
				name,
				run: () => format(value, style, overrides),
				fallback: () => fallback(value),
			});
	const range =
		<Value, Options>(name: string, format: WithParts<Value, Options>) =>
		(
			start: Value,
			end: Value,
			style?: string | Options,
			overrides?: Partial<Options>,
		) =>
			safe({
				...reader,
				name,
				run: () => {
					const write = format.select(style, overrides);
					return (
						write.native?.formatRange?.(start, end) ??
						`${write(start)} – ${write(end)}`
					);
				},
				fallback: () => `${String(start)} – ${String(end)}`,
			});

	const parts =
		<Value, Options>(
			name: string,
			method: WithParts<Value, Options>["formatToParts"],
			fallback: (value: Value) => string = String,
		) =>
		(value: Value, style?: string | Options, overrides?: Partial<Options>) =>
			safe({
				...reader,
				name,
				run: () => method(value, style, overrides),
				fallback: () => [{ type: "literal", value: fallback(value) }],
			});
	const relative =
		<Result>(
			method: (
				value: RelativeTime,
				style?: string | Intl.RelativeTimeFormatOptions,
				overrides?: Intl.RelativeTimeFormatOptions,
			) => Result,
			fallback: (day: Date | number) => Result,
		) =>
		(
			day: Date | number,
			now: Date | number,
			style?: string | Intl.RelativeTimeFormatOptions,
			overrides?: Intl.RelativeTimeFormatOptions,
		) =>
			safe({
				...reader,
				name: "relativeTime",
				run: () =>
					method(toRelativeTime(Number(day) - Number(now)), style, overrides),
				fallback: () => fallback(day),
			});
	return {
		numberToParts: parts("number", formats.number.formatToParts),
		dateToParts: parts("date", formats.date.formatToParts),
		timeToParts: parts("time", formats.time.formatToParts),
		duration: (value, style) =>
			safe({
				...reader,
				name: "duration",
				run: () => formatDuration(best, value, style),
				fallback: () =>
					Object.entries(value)
						.map(([unit, count]) => `${String(count)} ${unit}`)
						.join(", "),
			}),
		displayName: wrap("displayName", extra.displayName),
		number: wrap("number", formats.number),
		numberRange: range("numberRange", formats.number),
		date: wrap("date", formats.date),
		time: wrap("time", formats.time),
		dateRange: range("dateRange", formats.date),
		list: wrap("list", extra.list, joinList),
		listToParts: parts("list", extra.list.formatToParts, joinList),
		relativeTime: relative(extra.relativeTime, String),
		relativeTimeToParts: relative(extra.relativeTime.formatToParts, (day) => [
			{ type: "literal", value: String(day) },
		]),
	};
}
