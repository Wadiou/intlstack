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
function copyLocales<L extends string>(locales: readonly L[]): readonly L[] {
	if (locales.length === 0) throw new IntlstackError("NO_LOCALES");
	const seen = new Set<L>();
	for (const locale of locales) {
		if (locale === "" || locale !== locale.trim()) {
			throw new IntlstackError("INVALID_LOCALE", { detail: `"${locale}"` });
		}
		if (seen.has(locale)) {
			throw new IntlstackError("DUPLICATE_LOCALE", { detail: locale });
		}
		seen.add(locale);
	}
	return Object.freeze([...seen]);
}

/**
 * Checks that every fallback uses known locales, and copies them.
 *
 * @param locales - Locales of the app
 * @param input - Fallbacks of the app, if any
 * @returns A frozen copy, empty when there are none
 */
function copyFallback<L extends string>(
	locales: readonly L[],
	input: FallbackMap<L> | undefined,
): FallbackMap<L> {
	const fallback: Partial<Record<L, readonly L[]>> = {};
	for (const [locale, chain] of Object.entries<readonly L[] | undefined>(
		input ?? {},
	)) {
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
 * @internal
 * @param settings - Locales, default locale and optional fallbacks
 * @returns A frozen copy, with an empty `fallback` when there is none
 * @throws `NO_LOCALES`, `INVALID_LOCALE`, `DUPLICATE_LOCALE`, `UNKNOWN_DEFAULT_LOCALE` or
 * `UNKNOWN_FALLBACK_LOCALE`
 */
export function checkLocales<L extends string, D extends L>(
	settings: LocaleSettings<L, D>,
): CheckedLocales<L, D> {
	const locales = copyLocales(settings.locales);
	const { defaultLocale } = settings;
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
