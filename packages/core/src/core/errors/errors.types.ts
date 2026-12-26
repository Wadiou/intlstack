import type { errorTexts } from "./error-texts.ts";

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
