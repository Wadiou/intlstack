import type { RelativeTime } from "./styles.types.ts";

/** Internal call shape shared by Intl-based formats. */
export type StyledFormat<Value, Options> = (
	value: Value,
	style?: string | Options,
	overrides?: Partial<Options>,
) => string;

/** A single segment returned by Intl.formatToParts. */
export type FormatPart = { readonly type: string; readonly value: string };
/** Common native operations. Some engines only format individual values. */
export type NativeFormat<Value> = {
	readonly format: (value: Value) => string;
	readonly formatToParts: (value: Value) => readonly FormatPart[];
	readonly formatRange?: (start: Value, end: Value) => string;
};

/** One resolved preset. Only native number and date formatters can collapse a range. */
export type Format<Value> = ((value: Value) => string) & {
	readonly parts?: (value: Value) => readonly FormatPart[];
	readonly native?: NativeFormat<Value>;
};

/** Styled formats expose their underlying Intl parts. */
export type WithParts<Value, Options> = StyledFormat<Value, Options> & {
	readonly select: (
		style?: string | Options,
		overrides?: Partial<Options>,
	) => Format<Value>;
	readonly formatToParts: (
		...args: Parameters<StyledFormat<Value, Options>>
	) => readonly FormatPart[];
};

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
export type FormatList = WithParts<readonly string[], Intl.ListFormatOptions>;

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
export type FormatRelativeTime = WithParts<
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
