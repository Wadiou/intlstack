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
 * @returns The same error when it is ours, or a `FORMAT_FAILED` one with the other as its `cause`
 */
export function asIntlstackError(
	problem: unknown,
	detail: string,
): IntlstackError {
	return problem instanceof IntlstackError
		? problem
		: new IntlstackError("FORMAT_FAILED", { detail, cause: problem });
}
