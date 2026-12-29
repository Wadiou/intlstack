import type { Config } from "../config/config.types.ts";
import type {
	DateOptions,
	NumberOptions,
} from "../core/intl/intl-options.types.ts";
import type { DateStyleName } from "../formats/date.ts";
import type { DisplayNameStyleName } from "../formats/display-name.ts";
import type { Duration, DurationOptions } from "../formats/duration.ts";
import type {
	FormatPart,
	FormatDate,
	FormatDisplayName,
	FormatDateRange,
	FormatList,
	FormatNumber,
	FormatNumberRange,
	FormatRelativeTime,
} from "../formats/formats.types.ts";
import type { ListStyleName } from "../formats/list.ts";
import type { NumberStyleName } from "../formats/number.ts";
import type { RelativeTimeStyleName } from "../formats/relative-time.ts";
import type { Formats } from "../formats/styles.types.ts";

/** The names of the styles an app has of one kind. */
type StyleName<Styles> = keyof NonNullable<Styles> & string;

/** Use options directly or override an option-based preset for one call. */
type StyleArgs<Name extends string, Options> =
	| [style?: Name | Options]
	| [style: Name, overrides?: Partial<Options>];

/**
 * Writes values in one language, outside a message. `createFormatter` makes it.
 *
 * **Details**
 *
 * Pass a built-in or configured style name, inline options, or a name followed by overrides.
 *
 * **Example** (A price in a table)
 *
 * ```ts
 * function price(format: Formatter<Formats<"money">>, value: number): string {
 * 	return format.number(value, "money");
 * }
 * ```
 *
 * @template AppFormats - Styles of the app. Any name is allowed by default
 */
export type Formatter<AppFormats extends Formats = Formats> = {
	/** Locale-aware parts use the same presets and overrides as the text methods. */
	readonly listToParts: (
		...args: Parameters<Formatter<AppFormats>["list"]>
	) => readonly FormatPart[];
	readonly relativeTimeToParts: (
		...args: Parameters<Formatter<AppFormats>["relativeTime"]>
	) => readonly (FormatPart & {
		readonly unit?: Intl.RelativeTimeFormatUnit;
	})[];
	readonly numberToParts: (
		...args: Parameters<Formatter<AppFormats>["number"]>
	) => readonly FormatPart[];
	readonly dateToParts: (
		...args: Parameters<Formatter<AppFormats>["date"]>
	) => readonly FormatPart[];
	readonly timeToParts: (
		...args: Parameters<Formatter<AppFormats>["time"]>
	) => readonly FormatPart[];
	readonly duration: (value: Duration, options?: DurationOptions) => string;
	/** Localizes a code. The default style is language. */
	readonly displayName: (
		code: string,
		...style: StyleArgs<
			DisplayNameStyleName | StyleName<AppFormats["displayName"]>,
			Intl.DisplayNamesOptions
		>
	) => string;
	/** Writes both endpoints with the same presets and overrides as number. */
	readonly numberRange: (
		start: number | bigint,
		end: number | bigint,
		...style: StyleArgs<
			NumberStyleName | StyleName<AppFormats["number"]>,
			NumberOptions
		>
	) => string;
	/** Writes a number. Without a style, it is a plain number. */
	readonly number: (
		value: number | bigint,
		...style: StyleArgs<
			NumberStyleName | StyleName<AppFormats["number"]>,
			NumberOptions
		>
	) => string;
	/** Writes a date. A number is milliseconds, and the style is `medium` when none is named. */
	readonly date: (
		value: Date | number,
		...style: StyleArgs<
			DateStyleName | StyleName<AppFormats["date"]>,
			DateOptions
		>
	) => string;
	/**
	 * Writes two dates, such as "Jan 5 – 8, 2026". What they share is written once.
	 *
	 * The styles are those of `date`. A style with an hour gives the times too.
	 */
	readonly dateRange: (
		start: Date | number,
		end: Date | number,
		...style: StyleArgs<
			DateStyleName | StyleName<AppFormats["date"]>,
			DateOptions
		>
	) => string;
	/** Writes a time. A number is milliseconds, and the style is `medium` when none is named. */
	readonly time: (
		value: Date | number,
		...style: StyleArgs<
			DateStyleName | StyleName<AppFormats["time"]>,
			DateOptions
		>
	) => string;
	/** Writes a list, such as "a, b, and c". `disjunction` says "or", and `unit` only separates. */
	readonly list: (
		items: readonly string[],
		...style: StyleArgs<
			ListStyleName | StyleName<AppFormats["list"]>,
			Intl.ListFormatOptions
		>
	) => string;
	/**
	 * Writes how far a date is from `now`, such as "3 days ago". Numbers are milliseconds.
	 *
	 * Give a server and a browser the same `now`, or they can print different texts.
	 */
	readonly relativeTime: (
		date: Date | number,
		now: Date | number,
		...style: StyleArgs<
			RelativeTimeStyleName | StyleName<AppFormats["relativeTime"]>,
			Intl.RelativeTimeFormatOptions
		>
	) => string;
};

/**
 * How one locale writes the values of messages. Each function throws on a problem.
 *
 * **Example** (Those of English)
 *
 * ```ts
 * const formats: LocaleFormats = {
 * 	number: createNumberFormat("en"),
 * 	date: createDateFormat("en"),
 * 	time: createTimeFormat("en"),
 * };
 * ```
 */
export type LocaleFormats = {
	readonly number: FormatNumber;
	readonly date: FormatDate;
	readonly time: FormatDate;
};

/**
 * How one locale writes what only a formatter can. Each function throws on a problem.
 *
 * **Example** (Those of English)
 *
 * ```ts
 * const formats: ExtraFormats = {
 * 	displayName: createDisplayNameFormat("en"),
 * 	dateRange: createDateRangeFormat("en"),
 * 	list: createListFormat("en"),
 * 	relativeTime: createRelativeTimeFormat("en"),
 * };
 * ```
 */
export type ExtraFormats = {
	readonly displayName: FormatDisplayName;
	readonly dateRange: FormatDateRange;
	readonly numberRange: FormatNumberRange;
	readonly list: FormatList;
	readonly relativeTime: FormatRelativeTime;
};

/**
 * What `createFormatter` needs.
 *
 * **Example** (A German reader who lives in Tokyo)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "de"], defaultLocale: "en" });
 * const options: FormatterOptions<Formats> = {
 * 	config,
 * 	locale: "de",
 * 	timeZone: "Asia/Tokyo",
 * };
 * ```
 */
export type FormatterOptions<AppFormats extends Formats> = {
	/** The config of the app. */
	readonly config: Config<string, string, AppFormats>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
	/** Time zone of the reader, such as `Asia/Tokyo`. The one of the config when it is unknown or wrong. */
	readonly timeZone?: string | undefined;
};
