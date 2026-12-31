import { IntlstackError } from "./intlstack-error.ts";

/**
 * Turns anything that was thrown into an error of intlstack.
 *
 * **Example** (An error of `Intl`)
 *
 * ```ts
 * const error = asIntlstackError(new RangeError("Invalid date"), "cart.date");
 *
 * error.code; // => "FORMAT_FAILED"
 * error.message; // => "FORMAT_FAILED: cart.date (it could not be written, see `cause`)"
 * ```
 *
 * @internal
 * @param problem - What was thrown
 * @param detail - What failed. Only used for an error that is not ours
 * @param fallback - Code for failures outside Intlstack
 * @returns The original Intlstack error or a new error retaining the cause
 */
export function asIntlstackError(
	problem: unknown,
	detail: string,
	fallback: "FORMAT_FAILED" | "LOAD_FAILED" = "FORMAT_FAILED",
): IntlstackError {
	return problem instanceof IntlstackError
		? problem
		: new IntlstackError(fallback, { detail, cause: problem });
}

/**
 * A catalog from a second installation uses a different error constructor.
 * @param problem - Failure reported by the catalog
 * @param locale - Language requested by the reader
 * @returns The catalog's load error or a failure retaining the original cause
 */
export function asLoadError(problem: unknown, locale: string): IntlstackError {
	if (
		// oxlint-disable-next-line no-restricted-globals -- recognize native errors across installations
		problem instanceof Error &&
		problem.name === "IntlstackError" &&
		"code" in problem &&
		problem.code === "LOAD_FAILED"
	)
		return problem as IntlstackError;
	return asIntlstackError(problem, locale, "LOAD_FAILED");
}
