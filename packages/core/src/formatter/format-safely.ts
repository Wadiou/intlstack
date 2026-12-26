import type { Behaviour } from "../config/config.types.ts";
import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";

/** What a problem is reported with, and where to. */
type Report = Pick<Behaviour, "onError"> & {
	/** What is written, such as `number`. */
	readonly kind: string;
	/** Locale of the reader. */
	readonly locale: string;
};

/**
 * Makes a format that never throws.
 *
 * **Details**
 *
 * A problem goes to `onError`, and something plain is shown, so a page keeps working.
 *
 * **Example** (A style that does not exist)
 *
 * ```ts
 * const format = formatSafely(createNumberFormat("en"), {
 * 	kind: "number",
 * 	locale: "en",
 * 	onError: () => {},
 * });
 *
 * format(1234.5); // => "1,234.5"
 * format(1234.5, "mony"); // => "1234.5"
 * ```
 *
 * @internal
 * @param format - The format, which can throw
 * @param report - What a problem is reported with, and where to
 * @param plain - What to show then. The value as JavaScript writes it by default
 * @returns The safe format
 */
export function formatSafely<Value>(
	format: (value: Value, style?: string) => string,
	report: Report,
	plain: (value: Value) => string = String,
): (value: Value, style?: string) => string {
	const { kind, locale, onError } = report;

	return (value, style) => {
		try {
			return format(value, style);
		} catch (error) {
			// Such as a style that does not exist.
			onError(asIntlstackError(error, kind), { key: undefined, locale });

			return plain(value);
		}
	};
}
