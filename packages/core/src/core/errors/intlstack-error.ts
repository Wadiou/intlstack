import type { ErrorCode, ErrorDetails } from "./errors.types.ts";

/**
 * The error intlstack throws.
 *
 * **Details**
 *
 * The message is the code, followed by the detail when there is one. Check `code` and not the message.
 *
 * **Example** (Telling a wrong locale apart)
 *
 * ```ts
 * const error = new IntlstackError("DUPLICATE_LOCALE", { detail: "fr" });
 *
 * error.code; // => "DUPLICATE_LOCALE"
 * error.message; // => "DUPLICATE_LOCALE: fr"
 * ```
 */
export class IntlstackError extends Error {
	/** Why it failed. */
	readonly code: ErrorCode;
	/** The error that led to this one, if any. */
	declare readonly cause?: unknown;

	constructor(code: ErrorCode, { detail, cause }: ErrorDetails = {}) {
		// "DUPLICATE_LOCALE: fr", or only the code.
		super(detail === undefined ? code : `${code}: ${detail}`);

		this.name = "IntlstackError";
		this.code = code;

		// Set by hand, because not every JavaScript engine reads the `cause` option of `Error`.
		if (cause !== undefined) this.cause = cause;
	}
}
