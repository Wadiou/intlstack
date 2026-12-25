import type { Config } from "intlstack";
import { attempt, hasLocale } from "intlstack";

import type { FirstVisit, FoundLocale } from "./locale.types.ts";
import type { Sources } from "./sources.ts";

/**
 * Finds the language of a reader when the URL has none. The same on a server and in a browser.
 *
 * **Example** (A saved language, before a guess)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const closestLocale = createClosestLocale(config.locales);
 * const sources = { persist: [() => "fr"], infer: [() => ["en"]] };
 *
 * await detectLocale({ config, closestLocale, firstVisit: "redirect" }, sources);
 * // => { locale: "fr", from: "persist", suggested: undefined }
 * ```
 *
 * @internal
 * @param settings - How the app wants it
 * @param settings.config - Config of the app
 * @param settings.closestLocale - Finds the locale that suits a guess
 * @param settings.firstVisit - What a guess does
 * @param sources - What to ask, in order
 * @returns The first language found, or the default one
 */
export async function detectLocale<Locale extends string>(
	settings: {
		readonly config: Config<Locale>;
		readonly closestLocale: (wanted: readonly string[]) => Locale | undefined;
		readonly firstVisit: FirstVisit;
	},
	sources: Sources,
): Promise<FoundLocale<Locale>> {
	const { config, closestLocale, firstVisit } = settings;
	const { defaultLocale } = config;

	// Step 1: a language the reader chose before. Each place is asked in order, and the first good answer wins.
	for (const read of sources.persist) {
		// "fr" from the cookie "LOCALE=fr", or undefined when there is none, or when the place fails.
		const saved = await attempt(config, "PERSIST_FAILED", read);
		// Skips a language that the app does not have, such as an old "de".
		if (hasLocale(config.locales, saved)) {
			return { locale: saved, from: "persist", suggested: undefined };
		}
	}

	// Step 2: a guess. The reader has not chosen, so the browser is asked.
	for (const read of sources.infer) {
		// ["fr-CA", "en"] from the browser. A guess of the app can also be one text, such as "fr".
		const wanted = await attempt(config, "INFER_FAILED", read);
		const list = typeof wanted === "string" ? [wanted] : (wanted ?? []);
		// "fr-CA" gets "fr", because it is the closest one the app has.
		const locale = closestLocale(list);
		if (locale === undefined) continue;
		// With "suggest", "ar" is only offered: { locale: "en", from: "default", suggested: "ar" }.
		// A guess that is already the default language has nothing to offer.
		return firstVisit === "suggest" && locale !== defaultLocale
			? { locale: defaultLocale, from: "default", suggested: locale }
			: { locale, from: "infer", suggested: undefined };
	}

	// Step 3: nothing was found.
	return { locale: defaultLocale, from: "default", suggested: undefined };
}
