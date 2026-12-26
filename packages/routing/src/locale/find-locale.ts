import type { Config } from "intlstack";
import { hasLocale } from "intlstack";
import { attempt } from "intlstack/utils";

import type { FirstVisit, FoundLocale } from "./locale.types.ts";
import type { Sources } from "./sources.ts";

/**
 * Finds the language of a reader. This is the only place that knows the order, on a server and in a browser:
 *
 * 1. the URL
 * 2. the language the reader chose before
 * 3. a guess
 * 4. the default language
 *
 * **Example** (French is saved, and the browser is in English)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const closestLocale = createClosestLocale(config.locales);
 * const settings = { config, closestLocale, firstVisit: "redirect" };
 * const saved = { persist: [() => "fr"], infer: [() => ["en"]] };
 *
 * // "/en/about" is opened: the URL wins.
 * await findLocale(settings, { url: "en", ...saved }); // => { locale: "en", from: "url", suggested: undefined }
 * // "/about" is opened: the saved one wins.
 * await findLocale(settings, { url: undefined, ...saved }); // => { locale: "fr", from: "persist", suggested: undefined }
 * ```
 *
 * @internal
 * @param settings - How the app wants it
 * @param settings.config - Config of the app
 * @param settings.closestLocale - Finds the locale that suits a guess
 * @param settings.firstVisit - What a guess does
 * @param sources - The language of the URL, if any, and what to ask after it
 * @returns The first language found, or the default one
 */
export async function findLocale<Locale extends string>(
	settings: {
		readonly config: Config<Locale>;
		readonly closestLocale: (wanted: readonly string[]) => Locale | undefined;
		readonly firstVisit: FirstVisit;
	},
	sources: Sources & { readonly url: Locale | undefined },
): Promise<FoundLocale<Locale>> {
	const { config, closestLocale, firstVisit } = settings;
	const { defaultLocale } = config;

	// Step 1: the language of the URL, such as "en" in "/en/about". The reader opened exactly this page, so it wins, and
	// no place is asked.
	if (sources.url !== undefined) {
		return { locale: sources.url, from: "url", suggested: undefined };
	}

	// Step 2: a language the reader chose before. Each place is asked in order, and the first good answer wins.
	for (const read of sources.persist) {
		// "fr" from the cookie "LOCALE=fr", or undefined when there is none, or when the place fails.
		const saved = await attempt(config, "PERSIST_FAILED", read);
		// Skips a language that the app does not have, such as an old "de".
		if (hasLocale(config.locales, saved)) {
			return { locale: saved, from: "persist", suggested: undefined };
		}
	}

	// Step 3: a guess. The reader has not chosen, so the browser is asked.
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

	// Step 4: nothing was found.
	return { locale: defaultLocale, from: "default", suggested: undefined };
}
