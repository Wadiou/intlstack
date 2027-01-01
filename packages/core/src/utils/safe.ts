import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import type { ErrorHandler } from "../core/errors/errors.types.ts";
import type { IntlstackError } from "../core/errors/intlstack-error.ts";

/** A synchronous operation with a caller-supplied fallback. */
type SafeOptions<Result> = {
	/** What failed, for the error message: `number` gives "FORMAT_FAILED: number (…)". */
	readonly name: string;
	/** The locale of the reader. */
	readonly locale: string;
	/** The key of the message, if there is one. */
	readonly key?: string;
	/** The work, which can throw. */
	readonly run: () => Result;
	/** Gives the result when something throws. */
	readonly fallback: (error: IntlstackError) => Result;
	readonly onError: ErrorHandler;
};

/**
 * Report a failed operation once. A caller can throw from either callback to stop recovery.
 * @param options - Operation, error context and fallback
 * @returns The result or its fallback
 */
export function safe<Result>(options: SafeOptions<Result>): Result {
	const { run, fallback, onError, key, locale, name } = options;
	try {
		return run();
	} catch (error) {
		const problem = asIntlstackError(error, name);
		onError(problem, { key, locale });
		return fallback(problem);
	}
}
