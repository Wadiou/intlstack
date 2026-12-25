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
export type ErrorCode =
	/** `locales` is empty. */
	| "NO_LOCALES"
	/** A locale is empty, or has spaces around it. */
	| "INVALID_LOCALE"
	/** A locale is in `locales` twice. */
	| "DUPLICATE_LOCALE"
	/** `defaultLocale` is not in `locales`. */
	| "UNKNOWN_DEFAULT_LOCALE"
	/** `fallback` uses a locale that is not in `locales`. */
	| "UNKNOWN_FALLBACK_LOCALE"
	/** A time zone has a name `Intl` does not know. */
	| "INVALID_TIME_ZONE"
	/** A message is not valid ICU. The detail says what was expected, and where. */
	| "INVALID_MESSAGE"
	/** A message uses a style that is neither an ICU one nor in `formats`. */
	| "UNKNOWN_FORMAT"
	/** A message needs a value that was not given. */
	| "MISSING_VALUE"
	/** A value has the wrong type, such as a string where the message needs a number. */
	| "INVALID_VALUE"
	/** No locale has the text of a key. */
	| "MISSING_MESSAGE"
	/** The messages of a locale could not be downloaded. See `cause`. */
	| "LOAD_FAILED"
	/** The prefix of a locale is empty, or has a character that cannot be in one part of a URL. */
	| "INVALID_PREFIX"
	/** Two locales have the same prefix. */
	| "DUPLICATE_PREFIX"
	/** `persist` is empty, and with the prefix `never` the URL does not keep the language either. */
	| "NO_PERSIST"
	/** A place of `persist` could not be read or written, such as a database. See `cause`. */
	| "PERSIST_FAILED"
	/** A guess of `infer` failed. See `cause`. */
	| "INFER_FAILED"
	/** A hook was used outside the provider of its framework. */
	| "NO_PROVIDER"
	/** Writing a text failed outside intlstack, such as in a style of the app. See `cause`. */
	| "FORMAT_FAILED";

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
