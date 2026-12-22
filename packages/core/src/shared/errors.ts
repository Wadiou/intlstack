/** Every error code intlstack throws. Match on these, never on message text. */
export const errorCodes = {
	noLocales: "no_locales",
	invalidLocale: "invalid_locale",
	duplicateLocale: "duplicate_locale",
	unknownDefaultLocale: "unknown_default_locale",
	unknownFallbackLocale: "unknown_fallback_locale",
} as const;

export type ErrorCode = (typeof errorCodes)[keyof typeof errorCodes];

/** A plain `Error` with a stable `code` and, when there is one, a suggested fix. */
export type IntlstackError = Error & {
	readonly code: ErrorCode;
	readonly hint?: string;
};

const errorName = "IntlstackError";

export function createError(
	code: ErrorCode,
	message: string,
	hint?: string,
): IntlstackError {
	return Object.assign(new Error(`intlstack: ${message}`), {
		name: errorName,
		code,
		hint,
	});
}

/** Works across duplicate installs, because it checks the shape and not the constructor. */
export function isIntlstackError(value: unknown): value is IntlstackError {
	return (
		value instanceof Error &&
		value.name === errorName &&
		Object.values<unknown>(errorCodes).includes((value as IntlstackError).code)
	);
}
