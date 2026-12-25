import type { Config } from "../config/config.types.ts";
import type {
	FormatDate,
	FormatNumber,
	Formats,
} from "../formats/formats.types.ts";

/** The names of the styles an app has of one kind. */
type StyleName<Styles> = keyof NonNullable<Styles> & string;

/** The style names every app has for dates and times. */
type IcuStyle = "short" | "medium" | "long" | "full";

/** Writes values in one language, outside a message. `F` is the styles of the app. */
export type Formatter<F extends Formats = Formats> = {
	/** Writes a number. Without a style, it is a plain number. */
	readonly number: (
		value: number | bigint,
		style?: "integer" | "percent" | StyleName<F["number"]>,
	) => string;
	/** Writes a date. A number is milliseconds, and the style is `medium` when none is named. */
	readonly date: (
		value: Date | number,
		style?: IcuStyle | StyleName<F["date"]>,
	) => string;
	/** Writes a time. A number is milliseconds, and the style is `medium` when none is named. */
	readonly time: (
		value: Date | number,
		style?: IcuStyle | StyleName<F["time"]>,
	) => string;
};

/** How one locale writes numbers, dates and times. Each function throws on a problem. */
export type LocaleFormats = {
	readonly number: FormatNumber;
	readonly date: FormatDate;
	readonly time: FormatDate;
};

/** What `createFormatter` needs. */
export type FormatterOptions<F extends Formats> = {
	/** The config of the app. */
	readonly config: Config<string, string, F>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
};
