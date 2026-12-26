import { errorTexts } from "./error-texts.ts";
import type { ErrorCode, ErrorDetails } from "./errors.types.ts";

/**
 * The error intlstack throws.
 *
 * **Details**
 *
 * The message is the code, the detail when there is one, and what is wrong. Check `code` and not the message.
 *
 * **Example** (Telling a wrong locale apart)
 *
 * ```ts
 * const error = new IntlstackError("DUPLICATE_LOCALE", { detail: "fr" });
 *
 * error.code; // => "DUPLICATE_LOCALE"
 * error.message; // => "DUPLICATE_LOCALE: fr (it is in `locales` twice)"
 * ```
 */
export class IntlstackError extends Error {
	/** Why it failed. */
	readonly code: ErrorCode;
	/** The error that led to this one, if any. */
	declare readonly cause?: unknown;

	constructor(code: ErrorCode, { detail, cause }: ErrorDetails = {}) {
		const text = errorTexts[code];

		// "DUPLICATE_LOCALE: fr (it is in `locales` twice)", or "NO_LOCALES: add a locale to `locales`".
		super(`${code}: ${detail === undefined ? text : `${detail} (${text})`}`);

		this.name = "IntlstackError";
		this.code = code;

		// Set by hand, because not every JavaScript engine reads the `cause` option of `Error`.
		if (cause !== undefined) this.cause = cause;
	}
}
