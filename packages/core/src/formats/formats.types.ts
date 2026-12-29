import type { RelativeTime } from "./styles.types.ts";

/** Internal call shape shared by Intl-based formats. */
export type StyledFormat<Value, Options> = (
	value: Value,
	style?: string | Options,
	overrides?: Partial<Options>,
) => string;

/** A single segment returned by Intl.formatToParts. */
export type FormatPart = { readonly type: string; readonly value: string };
/** Number and date formats expose their underlying Intl parts. */
export type WithParts<Value, Options> = StyledFormat<Value, Options> & {
	readonly formatToParts: (
		...args: Parameters<StyledFormat<Value, Options>>
	) => readonly FormatPart[];
};

/** Endpoints for a number range. */
export type NumberRange = readonly [
	start: number | bigint,
	end: number | bigint,
];
/** Writes a range using a number style. */
export type FormatNumberRange = StyledFormat<
	NumberRange,
	Intl.NumberFormatOptions
>;

/**
 * Writes a number in one locale. `style` accepts a preset name or inline options.
 *
 * **Example** (German numbers)
 *
 * ```ts
 * const format: FormatNumber = createNumberFormat("de");
 *
 * format(1234.5); // => "1.234,5"
 * format(0.5, "percent"); // => "50 %"
 * ```
 */
export type FormatNumber = WithParts<number | bigint, Intl.NumberFormatOptions>;

/**
 * Writes a date or time in one locale. A number is milliseconds, and `style` accepts a preset name or inline options.
 *
 * **Example** (A long date)
 *
 * ```ts
 * const format: FormatDate = createDateFormat("en", { timeZone: "UTC" });
 *
 * format(Date.UTC(2026, 0, 5), "long"); // => "January 5, 2026"
 * ```
 */
export type FormatDate = WithParts<Date | number, Intl.DateTimeFormatOptions>;

/**
 * The first and last date of a range. A number is milliseconds.
 *
 * **Example** (A trip)
 *
 * ```ts
 * const trip: DateRange = [new Date("2026-01-05"), new Date("2026-01-08")];
 * ```
 */
export type DateRange = readonly [start: Date | number, end: Date | number];

/**
 * Writes a range of dates in one locale. `style` is the name of a date style.
 *
 * **Example** (A trip in German)
 *
 * ```ts
 * const format: FormatDateRange = createDateRangeFormat("de", {
 * 	timeZone: "UTC",
 * });
 *
 * format([Date.UTC(2026, 0, 5), Date.UTC(2026, 0, 8)], "long"); // => "5.–8. Januar 2026"
 * ```
 */
export type FormatDateRange = StyledFormat<
	DateRange,
	Intl.DateTimeFormatOptions
>;

/**
 * Writes a list in one locale. `style` accepts a preset name or inline options.
 *
 * **Example** (A French list)
 *
 * ```ts
 * const format: FormatList = createListFormat("fr");
 *
 * format(["a", "b"]); // => "a et b"
 * format(["a", "b"], "disjunction"); // => "a ou b"
 * ```
 */
export type FormatList = StyledFormat<
	readonly string[],
	Intl.ListFormatOptions
>;

/**
 * Writes a relative time in one locale. `style` accepts a preset name or inline options.
 *
 * **Example** (Three days ago, in French)
 *
 * ```ts
 * const format: FormatRelativeTime = createRelativeTimeFormat("fr");
 *
 * format({ count: -3, unit: "day" }); // => "il y a 3 jours"
 * ```
 */
export type FormatRelativeTime = StyledFormat<
	RelativeTime,
	Intl.RelativeTimeFormatOptions
>;

/**
 * Gives the plural case of a number, such as `one` or `few`. `ordinal` is for places: 1st, 2nd.
 *
 * **Example** ("1 item" and "3rd" in English)
 *
 * ```ts
 * const select: SelectPlural = createPluralSelect("en");
 *
 * select(1, false); // => "one"
 * select(3, true); // => "few"
 * ```
 */
export type SelectPlural = (value: number, ordinal: boolean) => string;

/** Localizes a language, region, script or currency code. */
export type FormatDisplayName = StyledFormat<string, Intl.DisplayNamesOptions>;
