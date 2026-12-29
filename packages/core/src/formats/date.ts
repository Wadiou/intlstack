import type {
	DateRange,
	FormatDate,
	FormatDateRange,
} from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";
import type { DateStyle, StyleContext } from "./styles.types.ts";

/** Settings of a date or time format. */
type DateFormatOptions = {
	/** Time zone name, such as `Europe/Paris`. Without it, a server and a browser can print different days. */
	readonly timeZone?: string | undefined;
	/** Styles of the app, by name. A style can set its own time zone. */
	readonly styles?: Readonly<Record<string, DateStyle>> | undefined;
};

/** The built-in styles of a date. ICU and `Intl` have the same ones. */
const dateStyles = {
	short: { dateStyle: "short" },
	medium: { dateStyle: "medium" },
	long: { dateStyle: "long" },
	full: { dateStyle: "full" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/**
 * The name of a built-in style for dates and times.
 *
 * **Example** (The style of `{day, date, long}`)
 *
 * ```ts
 * const style: DateStyleName = "long";
 * ```
 */
export type DateStyleName = keyof typeof dateStyles;

/** The built-in styles of a time. */
const timeStyles = {
	short: { timeStyle: "short" },
	medium: { timeStyle: "medium" },
	long: { timeStyle: "long" },
	full: { timeStyle: "full" },
} satisfies Record<DateStyleName, Intl.DateTimeFormatOptions>;

/**
 * Creates a date or time format, which differ only in their built-in styles.
 *
 * @param locale - Locale to format for
 * @param options - Time zone and styles of the app
 * @param builtIn - The built-in styles
 * @returns The format function
 */
function createFormat(
	locale: string,
	options: DateFormatOptions,
	builtIn: Record<DateStyleName, Intl.DateTimeFormatOptions>,
): FormatDate {
	return createStyledFormat<Intl.DateTimeFormatOptions, Date | number>({
		locale,
		timeZone: options.timeZone,
		styles: { ...builtIn, ...options.styles },
		unnamed: "medium",
		build: (style) => {
			// The style comes last, so its own time zone wins.
			const format = new Intl.DateTimeFormat(locale, {
				timeZone: options.timeZone,
				...style,
			});

			return Object.assign((value: Date | number) => format.format(value), {
				parts: (value: Date | number) => format.formatToParts(value),
			});
		},
	});
}

/**
 * Writes each date of a range on its own.
 *
 * **Example** (Two days, each written as a number)
 *
 * ```ts
 * joinRange([new Date(2026, 0, 5), new Date(2026, 0, 8)], (date) =>
 * 	String(new Date(date).getDate()),
 * ); // => "5 – 8"
 * ```
 *
 * @internal
 * @param range - The two dates
 * @param write - Writes one date
 * @returns Both texts, with a dash between them
 */
export function joinRange(
	range: DateRange,
	write: (date: Date | number) => string,
): string {
	return range.map((date) => write(date)).join(" – ");
}

/**
 * Makes a style for one date work for two.
 *
 * @param style - The style of the app
 * @returns The same `Intl` options, or a function that writes both dates
 */
function toRangeStyle(
	style: DateStyle,
):
	| Intl.DateTimeFormatOptions
	| ((range: DateRange, context: StyleContext) => string) {
	// `Intl` options work for two dates as they are. A function is called for each date.
	return typeof style === "function"
		? (range, context) => joinRange(range, (date) => style(date, context))
		: style;
}

/**
 * Creates the date format of one locale.
 *
 * **Details**
 *
 * The styles `short`, `medium`, `long` and `full` are those of `Intl`, so each locale decides how they look.
 * `medium` is used when none is named.
 *
 * **Example** (The four styles in English)
 *
 * ```ts
 * const format = createDateFormat("en", { timeZone: "UTC" });
 * const day = Date.UTC(2026, 0, 5);
 *
 * format(day, "short"); // => "1/5/26"
 * format(day); // => "Jan 5, 2026"
 * format(day, "long"); // => "January 5, 2026"
 * format(day, "full"); // => "Monday, January 5, 2026"
 * ```
 *
 * @internal
 * @param locale - Locale that decides how a date looks
 * @param options - Time zone and styles of the app
 * @returns The format function
 */
export function createDateFormat(
	locale: string,
	options: DateFormatOptions = {},
): FormatDate {
	return createFormat(locale, options, dateStyles);
}

/**
 * Creates the time format of one locale.
 *
 * **Details**
 *
 * The styles `short`, `medium`, `long` and `full` are those of `Intl`, so each locale decides how they look.
 * `medium` is used when none is named.
 *
 * **Example** (A time in German)
 *
 * ```ts
 * const format = createTimeFormat("de", { timeZone: "UTC" });
 * const time = Date.UTC(2026, 0, 5, 15, 30);
 *
 * format(time, "short"); // => "15:30"
 * format(time); // => "15:30:00"
 * ```
 *
 * @internal
 * @param locale - Locale that decides how a time looks
 * @param options - Time zone and styles of the app
 * @returns The format function
 */
export function createTimeFormat(
	locale: string,
	options: DateFormatOptions = {},
): FormatDate {
	return createFormat(locale, options, timeStyles);
}

/**
 * Creates the format of one locale for two dates, such as "Jan 5 – 8, 2026".
 *
 * **Details**
 *
 * The styles are those of a date, and what both dates share is written once. A style that is a function of the
 * app writes each date, and so does a runtime that cannot write ranges.
 *
 * **Example** (Three days in January)
 *
 * ```ts
 * const format = createDateRangeFormat("en", { timeZone: "UTC" });
 * const start = Date.UTC(2026, 0, 5);
 * const end = Date.UTC(2026, 0, 8);
 *
 * format([start, end]); // => "Jan 5 – 8, 2026"
 * format([start, start]); // => "Jan 5, 2026"
 * ```
 *
 * @internal
 * @param locale - Locale that decides how a range looks
 * @param options - Time zone and styles of the app
 * @returns The format function
 */
export function createDateRangeFormat(
	locale: string,
	options: DateFormatOptions = {},
): FormatDateRange {
	// The styles of the app, changed to take two dates.
	const styles = Object.entries(options.styles ?? {}).map(
		([name, style]) => [name, toRangeStyle(style)] as const,
	);

	return createStyledFormat<Intl.DateTimeFormatOptions, DateRange>({
		locale,
		timeZone: options.timeZone,
		styles: { ...dateStyles, ...Object.fromEntries(styles) },
		unnamed: "medium",
		build: (style) => {
			const format = new Intl.DateTimeFormat(locale, {
				timeZone: options.timeZone,
				...style,
			});

			// Some runtimes have no `formatRange`. There, each date is written alone.
			const write = (date: Date | number) => format.format(date);

			return ([start, end]) =>
				"formatRange" in format
					? format.formatRange(start, end)
					: joinRange([start, end], write);
		},
	});
}
