import type { RelativeTime } from "./styles.types.ts";

/**
 * Writes a number in one locale. `style` is the name of a style.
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
export type FormatNumber = (value: number | bigint, style?: string) => string;

/**
 * Writes a date or time in one locale. A number is milliseconds, and `style` is the name of a style.
 *
 * **Example** (A long date)
 *
 * ```ts
 * const format: FormatDate = createDateFormat("en", { timeZone: "UTC" });
 *
 * format(Date.UTC(2026, 0, 5), "long"); // => "January 5, 2026"
 * ```
 */
export type FormatDate = (value: Date | number, style?: string) => string;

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
export type FormatDateRange = (range: DateRange, style?: string) => string;

/**
 * Writes a list in one locale. `style` is the name of a style.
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
export type FormatList = (items: readonly string[], style?: string) => string;

/**
 * Writes a relative time in one locale. `style` is the name of a style.
 *
 * **Example** (Three days ago, in French)
 *
 * ```ts
 * const format: FormatRelativeTime = createRelativeTimeFormat("fr");
 *
 * format({ count: -3, unit: "day" }); // => "il y a 3 jours"
 * ```
 */
export type FormatRelativeTime = (time: RelativeTime, style?: string) => string;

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
