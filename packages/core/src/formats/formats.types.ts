import type {
	DateOptions,
	NumberOptions,
} from "../core/intl/intl-options.types.ts";

/** What a style function is told, besides the value. */
export type StyleContext = {
	/** The locale the text is written in. */
	readonly locale: string;
};

/** How a number is written: `Intl` options, or a function of the app. */
export type NumberStyle =
	| NumberOptions
	| ((value: number | bigint, context: StyleContext) => string);

/** How a date or time is written: `Intl` options, or a function of the app. A number is milliseconds. */
export type DateStyle =
	| DateOptions
	| ((value: Date | number, context: StyleContext) => string);

/** How a list is written: `Intl` options, or a function of the app. */
export type ListStyle =
	| Intl.ListFormatOptions
	| ((items: readonly string[], context: StyleContext) => string);

/** How far a moment is from another. */
export type RelativeTime = {
	/** Whole number of units. Negative in the past. */
	readonly count: number;
	/** The largest unit that fits. */
	readonly unit:
		| "second"
		| "minute"
		| "hour"
		| "day"
		| "week"
		| "month"
		| "year";
};

/** How a relative time is written: `Intl` options, or a function of the app. */
export type RelativeTimeStyle =
	| Intl.RelativeTimeFormatOptions
	| ((time: RelativeTime, context: StyleContext) => string);

/**
 * The styles of the app, by the name a message uses, as in `{price, number, money}`.
 *
 * A style named like a built-in one, such as `medium`, replaces it. The parameters are the names of the styles
 * of each kind.
 */
export type Formats<
	NumberName extends string = string,
	DateName extends string = string,
	TimeName extends string = string,
	ListName extends string = string,
	RelativeTimeName extends string = string,
> = {
	/** Styles for `{value, number, name}`. Built in: `integer` and `percent`. */
	readonly number?: Readonly<Record<NumberName, NumberStyle>>;
	/** Styles for `{value, date, name}`. Built in: `short`, `medium`, `long` and `full`. */
	readonly date?: Readonly<Record<DateName, DateStyle>>;
	/** Styles for `{value, time, name}`. Built in: `short`, `medium`, `long` and `full`. */
	readonly time?: Readonly<Record<TimeName, DateStyle>>;
	/** Styles for `format.list`. Built in: `conjunction`, `disjunction` and `unit`. */
	readonly list?: Readonly<Record<ListName, ListStyle>>;
	/** Styles for `format.relativeTime`. Built in: `long`, `short` and `narrow`. */
	readonly relativeTime?: Readonly<Record<RelativeTimeName, RelativeTimeStyle>>;
};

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
