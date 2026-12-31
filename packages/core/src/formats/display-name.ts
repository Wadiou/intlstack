import type { FormatDisplayName } from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";
import type { Formats } from "./styles.types.ts";

const displayNameStyles = {
	language: { type: "language" },
	region: { type: "region" },
	currency: { type: "currency" },
	script: { type: "script" },
} satisfies Record<string, Intl.DisplayNamesOptions>;

/** Built-in names for the code types. */
export type DisplayNameStyleName = keyof typeof displayNameStyles;

/**
 * Writes the name of a code in the reader's language.
 *
 * @internal
 * @param locale - Language to write in
 * @param styles - Named styles of the app
 * @returns A formatter that keeps the code when no name is available
 */
export function createDisplayNameFormat(
	locale: string,
	styles?: Formats["displayName"],
): FormatDisplayName {
	return createStyledFormat<Intl.DisplayNamesOptions, string>({
		locale,
		styles: { ...displayNameStyles, ...styles },
		unnamed: "language",
		build: (options) => {
			const names = new Intl.DisplayNames(locale, options);
			return (code) => names.of(code) ?? code;
		},
	});
}
