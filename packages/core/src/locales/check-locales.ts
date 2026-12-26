import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { hasLocale } from "./has-locale.ts";
import type {
	CheckedLocales,
	FallbackMap,
	LocaleSettings,
} from "./locales.types.ts";

/**
 * Checks the locales and copies them, so later changes to the input have no effect.
 *
 * @param locales - Locales of the app
 * @returns A frozen copy
 */
function copyLocales<Locale extends string>(
	locales: readonly Locale[],
): readonly Locale[] {
	if (locales.length === 0) throw new IntlstackError("NO_LOCALES");

	const seen = new Set<Locale>();

	for (const locale of locales) {
		// "", or " en"
		if (locale === "" || locale !== locale.trim()) {
			throw new IntlstackError("INVALID_LOCALE", { detail: `"${locale}"` });
		}

		// ["en", "en"]
		if (seen.has(locale)) {
			throw new IntlstackError("DUPLICATE_LOCALE", { detail: locale });
		}

		seen.add(locale);
	}

	// A copy, so changing the input later has no effect.
	return Object.freeze([...seen]);
}

/**
 * Checks that every fallback uses known locales, and copies them.
 *
 * @param locales - Locales of the app
 * @param input - Fallbacks of the app, if any
 * @returns A frozen copy, empty when there are none
 */
function copyFallback<Locale extends string>(
	locales: readonly Locale[],
	input: FallbackMap<Locale> | undefined,
): FallbackMap<Locale> {
	const fallback: Partial<Record<Locale, readonly Locale[]>> = {};

	// Each entry, such as "ca" with ["es"].
	for (const [locale, chain] of Object.entries<readonly Locale[] | undefined>(
		input ?? {},
	)) {
		// The first name that is not in `locales`, if any.
		const unknown = [locale, ...(chain ?? [])].find(
			(name) => !hasLocale(locales, name),
		);
		if (unknown !== undefined) {
			throw new IntlstackError("UNKNOWN_FALLBACK_LOCALE", { detail: unknown });
		}

		if (chain && hasLocale(locales, locale)) {
			fallback[locale] = Object.freeze([...chain]);
		}
	}

	return Object.freeze(fallback);
}

/**
 * Checks the locales of an app.
 *
 * **Example** (Two locales, and one that is not in the list)
 *
 * ```ts
 * checkLocales({ locales: ["en", "fr"], defaultLocale: "en" });
 * // => { locales: ["en", "fr"], defaultLocale: "en", fallback: {} }
 *
 * checkLocales<string, string>({ locales: ["en"], defaultLocale: "fr" }); // throws UNKNOWN_DEFAULT_LOCALE
 * ```
 *
 * @internal
 * @param settings - Locales, default locale and optional fallbacks
 * @returns A frozen copy, with an empty `fallback` when there is none
 * @throws `NO_LOCALES`, `INVALID_LOCALE`, `DUPLICATE_LOCALE`, `UNKNOWN_DEFAULT_LOCALE` or
 * `UNKNOWN_FALLBACK_LOCALE`
 */
export function checkLocales<Locale extends string, Default extends Locale>(
	settings: LocaleSettings<Locale, Default>,
): CheckedLocales<Locale, Default> {
	const locales = copyLocales(settings.locales);
	const { defaultLocale } = settings;

	// "fr", when `locales` is ["en"]
	if (!hasLocale(locales, defaultLocale)) {
		throw new IntlstackError("UNKNOWN_DEFAULT_LOCALE", {
			detail: defaultLocale,
		});
	}

	return Object.freeze({
		locales,
		defaultLocale,
		fallback: copyFallback(locales, settings.fallback),
	});
}
