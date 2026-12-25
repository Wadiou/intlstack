import type { Config } from "../config/config.types.ts";
import type { DateStyleName } from "../formats/date.ts";
import type {
	FormatDate,
	FormatDateRange,
	FormatList,
	FormatNumber,
	FormatRelativeTime,
} from "../formats/formats.types.ts";
import type { ListStyleName } from "../formats/list.ts";
import type { NumberStyleName } from "../formats/number.ts";
import type { RelativeTimeStyleName } from "../formats/relative-time.ts";
import type { Formats } from "../formats/styles.types.ts";

/** The names of the styles an app has of one kind. */
type StyleName<Styles> = keyof NonNullable<Styles> & string;

/** Writes values in one language, outside a message. `F` is the styles of the app. */
export type Formatter<F extends Formats = Formats> = {
	/** Writes a number. Without a style, it is a plain number. */
	readonly number: (
		value: number | bigint,
		style?: NumberStyleName | StyleName<F["number"]>,
	) => string;
	/** Writes a date. A number is milliseconds, and the style is `medium` when none is named. */
	readonly date: (
		value: Date | number,
		style?: DateStyleName | StyleName<F["date"]>,
	) => string;
	/**
	 * Writes two dates, such as "Jan 5 – 8, 2026". What they share is written once.
	 *
	 * The styles are those of `date`. A style with an hour gives the times too.
	 */
	readonly dateRange: (
		start: Date | number,
		end: Date | number,
		style?: DateStyleName | StyleName<F["date"]>,
	) => string;
	/** Writes a time. A number is milliseconds, and the style is `medium` when none is named. */
	readonly time: (
		value: Date | number,
		style?: DateStyleName | StyleName<F["time"]>,
	) => string;
	/** Writes a list, such as "a, b, and c". `disjunction` says "or", and `unit` only separates. */
	readonly list: (
		items: readonly string[],
		style?: ListStyleName | StyleName<F["list"]>,
	) => string;
	/**
	 * Writes how far a date is from `now`, such as "3 days ago". Numbers are milliseconds.
	 *
	 * Give a server and a browser the same `now`, or they can print different texts.
	 */
	readonly relativeTime: (
		date: Date | number,
		now: Date | number,
		style?: RelativeTimeStyleName | StyleName<F["relativeTime"]>,
	) => string;
};

/** How one locale writes the values of messages. Each function throws on a problem. */
export type LocaleFormats = {
	readonly number: FormatNumber;
	readonly date: FormatDate;
	readonly time: FormatDate;
};

/** How one locale writes what only a formatter can. Each function throws on a problem. */
export type ExtraFormats = {
	readonly dateRange: FormatDateRange;
	readonly list: FormatList;
	readonly relativeTime: FormatRelativeTime;
};

/** What `createFormatter` needs. */
export type FormatterOptions<F extends Formats> = {
	/** The config of the app. */
	readonly config: Config<string, string, F>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
	/** Time zone of the reader, such as `Asia/Tokyo`. The one of the config when it is unknown or wrong. */
	readonly timeZone?: string | undefined;
};
