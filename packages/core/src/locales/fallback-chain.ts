import { hasLocale } from "./has-locale.ts";
import type { CheckedLocales } from "./locales.types.ts";

/**
 * Finds the parent of a locale, which is the locale without its last part.
 *
 * @param locale - A locale such as `zh-Hant-TW`
 * @returns The parent, here `zh-Hant`, or undefined when there is only one part
 */
function parentOf(locale: string): string | undefined {
	const end = locale.lastIndexOf("-");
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
): Locale[] {
	const chain = new Set<Locale>();
	let locale: string | undefined = requested;
	while (locale !== undefined) {
		if (hasLocale(config.locales, locale)) {
			chain.add(locale);
			for (const next of config.fallback[locale] ?? []) chain.add(next);
		}
		locale = parentOf(locale);
	}
	chain.add(config.defaultLocale);
	return [...chain];
}
