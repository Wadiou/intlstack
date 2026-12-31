/**
 * Every reason intlstack can fail, with what is wrong or how to fix it. Our other packages use the same list.
 *
 * **Details**
 *
 * The names are stable, so an app can check them. The texts can change, and ship to the browser, so they are short.
 *
 * **Example** (The message of an error)
 *
 * ```ts
 * new IntlstackError("DUPLICATE_LOCALE", { detail: "fr" }).message;
 * // => "DUPLICATE_LOCALE: fr (it is in `locales` twice)"
 * ```
 *
 * @internal
 */
export const errorTexts = {
	// Config
	NO_LOCALES: "add a locale to `locales`",
	INVALID_LOCALE: "a locale is empty, or has spaces around it",
	DUPLICATE_LOCALE: "it is in `locales` twice",
	UNKNOWN_DEFAULT_LOCALE: "`defaultLocale` is not in `locales`",
	UNKNOWN_FALLBACK_LOCALE: "`fallback` uses it, but it is not in `locales`",
	INVALID_TIME_ZONE: "it is not a time zone, such as Europe/Paris",

	// Messages
	DUPLICATE_BUNDLE: "this name already has messages",
	INVALID_MESSAGE: "the message is not valid ICU",
	MISSING_MESSAGE: "no locale has this message",
	MISSING_VALUE: "the message needs this value",
	INVALID_VALUE: "this value has the wrong type",
	UNKNOWN_FORMAT: "this style is not in `formats`",
	FORMAT_FAILED: "it could not be written, see `cause`",
	LOAD_FAILED: "the messages of this locale did not load, see `cause`",
	NOT_MESSAGES: "the file is not an object with messages",

	// Routing
	INVALID_PREFIX: "a prefix is empty, or cannot be in a URL",
	DUPLICATE_PREFIX: "two locales have this prefix",
	NO_PERSIST: "with the prefix `never`, add a place to `persist`",
	PERSIST_FAILED: "a place of `persist` failed, see `cause`",
	INFER_FAILED: "a guess of `infer` failed, see `cause`",

	// Frameworks
	NO_PROVIDER: "a hook is used outside this component",
	NO_MIDDLEWARE: "add it to `requestMiddleware` in `src/start.ts`",
} as const;
