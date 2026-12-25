/**
 * Tells whether a value is one of the locales, and narrows its type to them.
 *
 * **Details**
 *
 * The match is exact, including upper and lower case.
 *
 * **Example** (A locale from a URL)
 *
 * ```ts
 * hasLocale(["en", "fr-CA"], "fr-CA"); // => true
 * hasLocale(["en", "fr-CA"], "fr-ca"); // => false
 * ```
 *
 * @param locales - Locales of the app
 * @param value - Any value, such as a part of a URL
 * @returns Whether it is one of them
 */
export function hasLocale<Locale extends string>(
	locales: readonly Locale[],
	value: unknown,
): value is Locale {
	return locales.some((locale) => locale === value);
}
