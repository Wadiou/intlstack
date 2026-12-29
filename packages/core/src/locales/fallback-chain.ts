import { hasLocale } from "./has-locale.ts";
import type { CheckedLocales } from "./locales.types.ts";

/** The default locale guarantees at least one entry. */
export type LocaleChain<Locale extends string> = [Locale, ...Locale[]];

/**
 * Finds the parent of a locale, which is the locale without its last part.
 *
 * @param locale - A locale such as `zh-Hant-TW`
 * @returns The parent, here `zh-Hant`, or undefined when there is only one part
 */
function parentOf(locale: string): string | undefined {
	// The last dash: 7 in "zh-Hant-TW"
	const end = locale.lastIndexOf("-");

	// "zh-Hant-TW" => "zh-Hant", and "zh" => undefined
	return end > 0 ? locale.slice(0, end) : undefined;
}

/**
 * Lists the locales to try for a requested one, best first.
 *
 * **Details**
 *
 * The order is the locale itself, its `fallback` list, its parent with the list of that parent, then the
 * default. A list is used as written: the lists of the locales inside it are not followed.
 *
 * **Example** (Hong Kong, with Traditional Chinese before `zh`)
 *
 * ```ts
 * const config = checkLocales({
 * 	locales: ["en", "zh", "zh-TW", "zh-HK"],
 * 	defaultLocale: "en",
 * 	fallback: { "zh-HK": ["zh-TW"] },
 * });
 *
 * fallbackChain(config, "zh-HK"); // => ["zh-HK", "zh-TW", "zh", "en"]
 * fallbackChain(config, "de"); // => ["en"]
 * ```
 *
 * @internal
 * @param config - Checked locales of the app
 * @param requested - Any string, such as a locale from a request
 * @returns Locales the app has, each once
 */
export function fallbackChain<Locale extends string>(
	config: CheckedLocales<Locale>,
	requested: string,
): LocaleChain<Locale> {
	// A `Set`, so each locale is there once.
	const chain = new Set<Locale>();

	// Starts with the requested locale, such as "zh-HK".
	let locale: string | undefined = requested;

	// Then goes from parent to parent: "zh-HK" => "zh" => undefined
	while (locale !== undefined) {
		// Only locales that the app has.
		if (hasLocale(config.locales, locale)) {
			chain.add(locale);

			// Its `fallback`: ["zh-TW"]
			for (const next of config.fallback[locale] ?? []) chain.add(next);
		}

		locale = parentOf(locale);
	}

	// "en" comes last, unless it is already there.
	chain.add(config.defaultLocale);

	return [...chain] as LocaleChain<Locale>;
}
