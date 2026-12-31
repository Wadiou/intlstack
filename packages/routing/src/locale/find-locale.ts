import type { Config } from "intlstack";
import { hasLocale } from "intlstack";
import { attempt } from "intlstack/utils";

import type { FirstVisit, FoundLocale } from "./locale.types.ts";
import type { LocaleSources } from "./sources.ts";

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
 * await findLocale(settings, saved, "en"); // => { locale: "en", from: "url", suggested: undefined }
 * // "/about" is opened: the saved one wins.
 * await findLocale(settings, saved); // => { locale: "fr", from: "persist", suggested: undefined }
 * ```
 *
 * @internal
 * @param settings - How the app wants it
 * @param settings.config - Config of the app
 * @param settings.closestLocale - Finds the locale that suits a guess
 * @param settings.firstVisit - What a guess does
 * @param sources - Preference and inference readers in priority order
 * @param urlLocale - Locale selected by the URL, if any
 * @returns The first language found, or the default one
 */
export async function findLocale<Locale extends string>(
	settings: {
		readonly config: Config<Locale>;
		readonly closestLocale: (
			candidates: readonly string[],
		) => Locale | undefined;
		readonly firstVisit: FirstVisit;
	},
	sources: LocaleSources,
	urlLocale?: Locale,
): Promise<FoundLocale<Locale>> {
	const { config, closestLocale, firstVisit } = settings;
	const { defaultLocale } = config;

	// An explicit URL locale wins without consulting storage or browser preferences.
	if (urlLocale !== undefined)
		return { locale: urlLocale, from: "url", suggested: undefined };

	// Continue past stale preferences, including locales removed from the app.
	for (const read of sources.persist) {
		const savedLocale = await attempt(config, "PERSIST_FAILED", read);
		if (hasLocale(config.locales, savedLocale))
			return { locale: savedLocale, from: "persist", suggested: undefined };
	}

	for (const read of sources.infer) {
		const preference = await attempt(config, "INFER_FAILED", read);
		const candidates =
			typeof preference === "string" ? [preference] : (preference ?? []);
		const locale = closestLocale(candidates);
		if (locale === undefined) continue;
		// A suggestion leaves the default locale active until the reader accepts.
		return firstVisit === "suggest" && locale !== defaultLocale
			? { locale: defaultLocale, from: "default", suggested: locale }
			: { locale, from: "infer", suggested: undefined };
	}

	return { locale: defaultLocale, from: "default", suggested: undefined };
}
