import type {
	DateOptions,
	NumberOptions,
} from "../core/intl/intl-options.types.ts";

/**
 * What a style function is told, besides the value.
 *
 * **Example** (A weight, with the digits of the language)
 *
 * ```ts
 * const kilos = (value: number | bigint, { locale }: StyleContext): string =>
 * 	`${value.toLocaleString(locale)} kg`;
 *
 * kilos(1234.5, { locale: "de" }); // => "1.234,5 kg"
 * ```
 */
export type StyleContext = {
	/** The locale the text is written in. */
	readonly locale: string;
	/** The reader's time zone for custom date, time and range styles. */
	readonly timeZone?: string | undefined;
};

/**
 * How a number is written: `Intl` options, or a function of the app.
 *
 * **Example** (One of each)
 *
 * ```ts
 * const money: NumberStyle = { style: "currency", currency: "EUR" };
 * const bytes: NumberStyle = (value, { locale }) => `${value.toLocaleString(locale)} B`;
 * ```
 */
export type NumberStyle =
	| NumberOptions
	| ((value: number | bigint, context: StyleContext) => string);

/**
 * How a date or time is written: `Intl` options, or a function of the app. A number is milliseconds.
 *
 * **Example** (One of each)
 *
 * ```ts
 * const month: DateStyle = { month: "long", year: "numeric" };
 * const iso: DateStyle = (value) => new Date(value).toISOString();
 * ```
 */
export type DateStyle =
	| DateOptions
	| ((value: Date | number, context: StyleContext) => string);

/**
 * How a list is written: `Intl` options, or a function of the app.
 *
 * **Example** (One of each)
 *
 * ```ts
 * const either: ListStyle = { type: "disjunction" };
 * const path: ListStyle = (items) => items.join(" / ");
 * ```
 */
export type ListStyle =
	| Intl.ListFormatOptions
	| ((items: readonly string[], context: StyleContext) => string);

/**
 * How far a moment is from another.
 *
 * **Example** (Three days ago, and in one hour)
 *
 * ```ts
 * const past: RelativeTime = { count: -3, unit: "day" };
 * const future: RelativeTime = { count: 1, unit: "hour" };
 * ```
 */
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

/**
 * How a relative time is written: `Intl` options, or a function of the app.
 *
 * **Example** (One that can say "yesterday", and one of the app)
 *
 * ```ts
 * const friendly: RelativeTimeStyle = { numeric: "auto" };
 * const code: RelativeTimeStyle = ({ count, unit }) => `${count} ${unit}`;
 * ```
 */
export type RelativeTimeStyle =
	| Intl.RelativeTimeFormatOptions
	| ((time: RelativeTime, context: StyleContext) => string);

/**
 * The styles of the app, by the name that messages and formatters use.
 *
 * **Details**
 *
 * A style named like a built-in one, such as `medium`, replaces it. Each kind has its own names, so there is a
 * parameter for each. `defineConfig` finds them, and `createFormatter` then refuses any other name.
 *
 * **Example** (A price, used as `{price, number, money}` or `format.number(5, "money")`)
 *
 * ```ts
 * const formats: Formats<"money"> = {
 * 	number: { money: { style: "currency", currency: "EUR" } },
 * };
 * ```
 *
 * @template NumberName - Names of the styles for numbers
 * @template DateName - Names of the styles for dates
 * @template TimeName - Names of the styles for times
 * @template ListName - Names of the styles for lists
 * @template DisplayNameStyle - Names of the styles for display names
 * @template RelativeTimeName - Names of the styles for relative times
 */
export type Formats<
	NumberName extends string = string,
	DateName extends string = string,
	TimeName extends string = string,
	ListName extends string = string,
	RelativeTimeName extends string = string,
	DisplayNameStyle extends string = string,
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
	/** Styles for localized language, region, script and currency names. */
	readonly displayName?: Readonly<
		Record<
			DisplayNameStyle,
			| Intl.DisplayNamesOptions
			| ((code: string, context: StyleContext) => string)
		>
	>;
};
