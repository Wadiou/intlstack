import type { errorTexts } from "./error-texts.ts";
import type { IntlstackError } from "./intlstack-error.ts";

/**
 * Why intlstack failed. These names are stable, so an app can check them.
 *
 * **Example** (Telling a missing text from other problems)
 *
 * ```ts
 * function advice(code: ErrorCode): string {
 * 	return code === "MISSING_MESSAGE" ? "Translate it" : "Fix the message";
 * }
 * ```
 */
export type ErrorCode = keyof typeof errorTexts;

/**
 * What is known about a failure, besides its code.
 *
 * **Example** (French could not be downloaded)
 *
 * ```ts
 * const details: ErrorDetails = { detail: "fr", cause: new Error("Offline") };
 * ```
 */
export type ErrorDetails = {
	/** The locale, style or place that is wrong. Kept short, because it ships to the browser. */
	readonly detail?: string;
	/** The error that led to this one. */
	readonly cause?: unknown;
};

/**
 * What a problem is about.
 *
 * **Example** (A text of the cart, for a French reader)
 *
 * ```ts
 * const context: ProblemContext = { key: "cart.items", locale: "fr" };
 * ```
 */
export type ProblemContext = {
	/** Key that was asked for, such as `cart.items`. Undefined when a formatter was used without a message. */
	readonly key: string | undefined;
	/** Locale that was asked for. */
	readonly locale: string;
};

/** Handles translation, formatting and adapter errors with the same context. */
export type ErrorHandler = (
	error: IntlstackError,
	context: ProblemContext,
) => void;
