import { IntlstackError } from "intlstack";

/**
 * What a prefix cannot be, because it would break the URL: `.` or `..`, or any text with a space or one of
 * `/ \ ? # %`.
 */
const breaksUrl = /^\.{1,2}$|[\s/\\?#%]/u;

/**
 * The prefix of each locale, both ways.
 *
 * **Example** (A link in the language of a prefix)
 *
 * ```ts
 * function home<Locale extends string>(
 * 	prefixes: Prefixes<Locale>,
 * 	locale: Locale,
 * ): string {
 * 	return `/${prefixes.of(locale)}`;
 * }
 * ```
 */
export type Prefixes<Locale extends string> = {
	/** The prefix of a locale, ready for a URL. */
	readonly of: (locale: Locale) => string;
	/** The locale that has a prefix, in capitals or not. */
	readonly localeOf: (prefix: string) => Locale | undefined;
};

/**
 * Reads a part of a URL.
 *
 * @param part - The part, which can be encoded
 * @returns The text. A part that is broken stays as it is
 */
function decode(part: string): string {
	try {
		return decodeURIComponent(part);
	} catch {
		return part;
	}
}

/**
 * Checks the prefixes of an app. A locale without one has its own name.
 *
 * **Example** (One prefix of the app, and one that is not valid)
 *
 * ```ts
 * const prefixes = createPrefixes(["en", "ar"], { ar: "arabic" });
 *
 * prefixes.of("ar"); // => "arabic"
 * prefixes.localeOf("ARABIC"); // => "ar"
 * prefixes.localeOf("ar"); // => undefined
 * createPrefixes(["en", "ar"], { ar: "a/b" }); // throws INVALID_PREFIX
 * ```
 *
 * @internal
 * @param locales - Locales of the app
 * @param custom - Prefixes that are not the name of the locale, if any
 * @returns The prefixes
 * @throws `INVALID_PREFIX` or `DUPLICATE_PREFIX`
 */
export function createPrefixes<Locale extends string>(
	locales: readonly Locale[],
	custom?: Readonly<Partial<Record<Locale, string>>>,
): Prefixes<Locale> {
	// Finds the locale of a prefix: { "en" => "en", "arabic" => "ar" }.
	const byPrefix = new Map<string, Locale>();
	// The prefix of a locale: "arabic" for "ar", and "en" for "en", which has none of its own.
	const nameOf = (locale: Locale): string => custom?.[locale] ?? locale;
	for (const locale of locales) {
		const prefix = nameOf(locale);
		if (prefix === "" || breaksUrl.test(prefix)) {
			throw new IntlstackError("INVALID_PREFIX", { detail: `"${prefix}"` });
		}

		// In small letters, so "/AR" and "/ar" are the same.
		const key = prefix.toLowerCase();
		if (byPrefix.has(key)) {
			throw new IntlstackError("DUPLICATE_PREFIX", { detail: prefix });
		}

		byPrefix.set(key, locale);
	}

	return {
		of: (locale) => encodeURIComponent(nameOf(locale)),
		localeOf: (prefix) => byPrefix.get(decode(prefix).toLowerCase()),
	};
}
