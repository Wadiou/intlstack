import type { RelativeTime } from "./styles.types.ts";

/** Writes a number in one locale. `style` is the name of a style. */
export type FormatNumber = (value: number | bigint, style?: string) => string;

/** Writes a date or time in one locale. A number is milliseconds, and `style` is the name of a style. */
export type FormatDate = (value: Date | number, style?: string) => string;

/** The first and last date of a range. A number is milliseconds. */
export type DateRange = readonly [start: Date | number, end: Date | number];

/** Writes a range of dates in one locale. `style` is the name of a date style. */
export type FormatDateRange = (range: DateRange, style?: string) => string;

/** Writes a list in one locale. `style` is the name of a style. */
export type FormatList = (items: readonly string[], style?: string) => string;

/** Writes a relative time in one locale. `style` is the name of a style. */
export type FormatRelativeTime = (time: RelativeTime, style?: string) => string;

/** Gives the plural case of a number, such as `one` or `few`. `ordinal` is for places: 1st, 2nd. */
export type SelectPlural = (value: number, ordinal: boolean) => string;
