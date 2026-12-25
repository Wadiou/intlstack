import type { FormatList, Formats } from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";

/** The kinds of list `Intl` knows, under the names it gives them. */
const intlStyles = {
	conjunction: { type: "conjunction" },
	disjunction: { type: "disjunction" },
	unit: { type: "unit" },
} satisfies Record<string, Intl.ListFormatOptions>;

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
		styles: { ...intlStyles, ...styles },
		unnamed: "conjunction",
		build: (options) => {
			const format = new Intl.ListFormat(locale, options);
			return (items) => format.format(items);
		},
	});
}
