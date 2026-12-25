import type { Config } from "intlstack";
import { attempt, hasLocale } from "intlstack";

import type { FoundLocale } from "./locale.types.ts";
import type { Readers } from "./readers.ts";

/**
 * Finds the language of a reader when the URL has none. The same on a server and in a browser.
 *
 * **Example** (A saved language, before a guess)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const closestLocale = createClosestLocale(config.locales);
 * const readers = { persist: [() => "fr"], infer: [() => ["en"]] };
 *
 * await findPreferredLocale(config, closestLocale, readers); // => { locale: "fr", from: "persist" }
 * ```
 *
 * @internal
 * @param config - Config of the app
 * @param closestLocale - Finds the locale that suits a guess
 * @param readers - What to ask, in order
 * @returns The first language found, or the default one
 */
export async function findPreferredLocale<Locale extends string>(
	config: Config<Locale>,
	closestLocale: (wanted: readonly string[]) => Locale | undefined,
	readers: Readers,
): Promise<FoundLocale<Locale>> {
	// Step 1: a language the reader chose before. Each place is asked in order, and the first good answer wins.
	for (const read of readers.persist) {
		// "fr" from the cookie "LOCALE=fr", or undefined when there is none, or when the place fails.
		const saved = await attempt(config, "PERSIST_FAILED", read);
		// Skips a language that the app does not have, such as an old "de".
		if (hasLocale(config.locales, saved)) {
			return { locale: saved, from: "persist" };
		}
	}

	// Step 2: a guess. The reader has not chosen, so the browser is asked.
	for (const read of readers.infer) {
		// ["fr-CA", "en"] from the browser. A guess of the app can also be one text, such as "fr".
		const wanted = await attempt(config, "INFER_FAILED", read);
		const list = typeof wanted === "string" ? [wanted] : (wanted ?? []);
		// "fr-CA" gets "fr", because it is the closest one the app has.
		const locale = closestLocale(list);
		if (locale !== undefined) return { locale, from: "infer" };
	}

	// Step 3: nothing was found.
	return { locale: config.defaultLocale, from: "default" };
}
