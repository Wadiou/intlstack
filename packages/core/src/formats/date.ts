import type { DateStyle, FormatDate } from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";

/** Settings of a date or time format. */
type DateFormatOptions = {
	/** Time zone name, such as `Europe/Paris`. Without it, a server and a browser can print different days. */
	readonly timeZone?: string;
	/** Styles of the app, by name. A style can set its own time zone. */
	readonly styles?: Readonly<Record<string, DateStyle>>;
};

/** The style names of ICU, which are also those of `Intl`. */
type IcuStyle = "short" | "medium" | "long" | "full";

/**
 * Creates a date or time format, which differ only in the `Intl` option they set.
 *
 * @param locale - Locale to format for
 * @param options - Time zone and styles of the app
 * @param toIntl - Gives the `Intl` options of an ICU style
 * @returns The format function
 */
function createFormat(
	locale: string,
	options: DateFormatOptions,
	toIntl: (style: IcuStyle) => Intl.DateTimeFormatOptions,
): FormatDate {
	return createStyledFormat<Intl.DateTimeFormatOptions, Date | number>({
		locale,
		styles: {
			short: toIntl("short"),
			medium: toIntl("medium"),
			long: toIntl("long"),
			full: toIntl("full"),
			...options.styles,
		},
		unnamed: "medium",
		build: (style) => {
			const format = new Intl.DateTimeFormat(locale, {
				timeZone: options.timeZone,
				...style,
			});
			return (value) => format.format(value);
		},
	});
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
	return createFormat(locale, options, (dateStyle) => ({ dateStyle }));
}

/**
 * Creates the time format of one locale.
 *
 * **Details**
 *
 * The styles `short`, `medium`, `long` and `full` are those of `Intl`, so each locale decides how they look.
 * `medium` is used when none is named.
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
	return createFormat(locale, options, (timeStyle) => ({ timeStyle }));
}
