import type {
	FormatNumber,
	FormatNumberRange,
	NumberRange,
} from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";
import type { Formats, StyleContext } from "./styles.types.ts";

/** The built-in styles. */
const numberStyles = {
	integer: { maximumFractionDigits: 0 },
	percent: { style: "percent" },
} satisfies Record<string, Intl.NumberFormatOptions>;

/**
 * The name of a built-in style for numbers.
 *
 * **Example** (The style of `{rate, number, percent}`)
 *
 * ```ts
 * const style: NumberStyleName = "percent";
 * ```
 */
export type NumberStyleName = keyof typeof numberStyles;

/**
 * Creates the number format of one locale.
 *
 * **Details**
 *
 * The ICU styles `integer` and `percent` are always there. A style of the app with the same name replaces
 * one of them.
 *
 * **Example** (A style of the app)
 *
 * ```ts
 * const format = createNumberFormat("en", {
 * 	money: { style: "currency", currency: "EUR" },
 * });
 *
 * format(1234.5); // => "1,234.5"
 * format(5, "money"); // => "€5.00"
 * ```
 *
 * @internal
 * @param locale - Locale whose digits and separators are used
 * @param styles - Styles of the app, by name
 * @returns The format function
 */
export function createNumberFormat(
	locale: string,
	styles?: Formats["number"],
): FormatNumber {
	return createStyledFormat<Intl.NumberFormatOptions, number | bigint>({
		locale,
		styles: { "": {}, ...numberStyles, ...styles },
		unnamed: "",
		build: (options) => {
			const format = new Intl.NumberFormat(locale, options);

			return Object.assign((value: number | bigint) => format.format(value), {
				parts: (value: number | bigint) => format.formatToParts(value),
			});
		},
	});
}

/**
 * Format a range with a single number style, including user-defined functions.
 * @param locale - Locale for both endpoints
 * @param styles - Named number styles
 * @returns A formatter for pairs of numbers
 */
export function createNumberRangeFormat(
	locale: string,
	styles?: Formats["number"],
): FormatNumberRange {
	const presets = Object.entries(styles ?? {}).map(
		([name, style]) =>
			[
				name,
				typeof style === "function"
					? (range: NumberRange, context: StyleContext) =>
							range.map((value) => style(value, context)).join(" – ")
					: style,
			] as const,
	);
	return createStyledFormat<Intl.NumberFormatOptions, NumberRange>({
		locale,
		styles: { "": {}, ...numberStyles, ...Object.fromEntries(presets) },
		unnamed: "",
		build: (options) => {
			const formatter: Intl.NumberFormat & {
				formatRange?: (...values: NumberRange) => string;
			} = new Intl.NumberFormat(locale, options);
			return ([start, end]) =>
				typeof formatter.formatRange === "function"
					? formatter.formatRange(start, end)
					: [formatter.format(start), formatter.format(end)].join(" – ");
		},
	});
}
