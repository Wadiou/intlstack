import type { FormatList } from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";
import type { Formats } from "./styles.types.ts";

/** The built-in styles: the kinds of list `Intl` knows. */
const listStyles = {
	conjunction: { type: "conjunction" },
	disjunction: { type: "disjunction" },
	unit: { type: "unit" },
} satisfies Record<string, Intl.ListFormatOptions>;

/**
 * The name of a built-in style for lists.
 *
 * **Example** (A list that says "or")
 *
 * ```ts
 * const style: ListStyleName = "disjunction";
 * ```
 */
export type ListStyleName = keyof typeof listStyles;

/**
 * Creates the list format of one locale.
 *
 * **Example** (The three kinds in English)
 *
 * ```ts
 * const format = createListFormat("en");
 *
 * format(["a", "b", "c"]); // => "a, b, and c"
 * format(["a", "b", "c"], "disjunction"); // => "a, b, or c"
 * format(["a", "b", "c"], "unit"); // => "a, b, c"
 * ```
 *
 * @internal
 * @param locale - Locale whose words and separators are used
 * @param styles - Styles of the app, by name
 * @returns The format function. `conjunction` is used when no style is named
 */
export function createListFormat(
	locale: string,
	styles?: Formats["list"],
): FormatList {
	return createStyledFormat<Intl.ListFormatOptions, readonly string[]>({
		locale,
		styles: { ...listStyles, ...styles },
		unnamed: "conjunction",
		build: (options) => {
			const format = new Intl.ListFormat(locale, options);

			return Object.assign((items: readonly string[]) => format.format(items), {
				parts: (items: readonly string[]) => format.formatToParts(items),
			});
		},
	});
}
