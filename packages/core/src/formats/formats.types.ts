/** What a style function is told, besides the value. */
export type StyleContext = {
	/** The locale the text is written in. */
	readonly locale: string;
};

/** How a number is written: `Intl` options, or a function of the app. */
export type NumberStyle =
	| Intl.NumberFormatOptions
	| ((value: number | bigint, context: StyleContext) => string);

/** How a date or time is written: `Intl` options, or a function of the app. A number is milliseconds. */
export type DateStyle =
	| Intl.DateTimeFormatOptions
	| ((value: Date | number, context: StyleContext) => string);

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
> = {
	/** Styles for `{value, number, name}`. Built in: `integer` and `percent`. */
	readonly number?: Readonly<Record<NumberName, NumberStyle>>;
	/** Styles for `{value, date, name}`. Built in: `short`, `medium`, `long` and `full`. */
	readonly date?: Readonly<Record<DateName, DateStyle>>;
	/** Styles for `{value, time, name}`. Built in: `short`, `medium`, `long` and `full`. */
	readonly time?: Readonly<Record<TimeName, DateStyle>>;
};

/** Writes a number in one locale. `style` is the name of a style. */
export type FormatNumber = (value: number | bigint, style?: string) => string;

/** Writes a date or time in one locale. A number is milliseconds, and `style` is the name of a style. */
export type FormatDate = (value: Date | number, style?: string) => string;

/** Gives the plural case of a number, such as `one` or `few`. `ordinal` is for places: 1st, 2nd. */
export type SelectPlural = (value: number, ordinal: boolean) => string;
