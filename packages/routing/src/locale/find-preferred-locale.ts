import type { Config } from "intlstack";
import { attempt, hasLocale } from "intlstack";

import type {
	FoundLocale,
	Infer,
	Persist,
	RoutingRequest,
} from "./locale.types.ts";

/**
 * Finds the language of a request when its URL has none.
 *
 * **Example** (A cookie, before the browser)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const places = {
 * 	persist: [cookie()],
 * 	infer: [acceptLanguage()],
 * 	closestLocale: createClosestLocale(config.locales),
 * };
 * const headers = new Headers({ cookie: "LOCALE=fr", "accept-language": "en" });
 *
 * await findPreferredLocale(config, places, { url: "/", headers }); // => { locale: "fr", from: "persist" }
 * ```
 *
 * @internal
 * @param config - Config of the app
 * @param places - Where a choice is saved, and how one is guessed
 * @param places.persist - Places that keep a choice, in order
 * @param places.infer - Guesses, in order
 * @param places.closestLocale - Finds the locale that suits a guess
 * @param request - The request
 * @returns The first language found, or the default one
 */
export async function findPreferredLocale<Locale extends string>(
	config: Config<Locale>,
	places: {
		readonly persist: readonly Persist[];
		readonly infer: readonly Infer[];
		readonly closestLocale: (wanted: readonly string[]) => Locale | undefined;
	},
	request: RoutingRequest,
): Promise<FoundLocale<Locale>> {
	// Step 1: a language the reader chose before. Each place is asked in order, and the first good answer wins.
	for (const { server } of places.persist) {
		// Only in the browser, such as its storage.
		if (server === false) continue;
		// "fr" from the cookie "LOCALE=fr", or undefined when there is none, or when the place fails.
		const saved = await attempt(config, "PERSIST_FAILED", () =>
			server.read({ request }),
		);
		// Skips a language that the app does not have, such as an old "de".
		if (hasLocale(config.locales, saved)) {
			return { locale: saved, from: "persist" };
		}
	}

	// Step 2: a guess. The reader has not chosen, so the browser is asked.
	for (const { server } of places.infer) {
		// Only in the browser.
		if (server === false) continue;
		// ["fr-CA", "en"] from the browser. A guess of the app can also be one text, such as "fr".
		const wanted = await attempt(config, "INFER_FAILED", () =>
			server.read({ request }),
		);
		const list = typeof wanted === "string" ? [wanted] : (wanted ?? []);
		// "fr-CA" gets "fr", because it is the closest one the app has.
		const locale = places.closestLocale(list);
		if (locale !== undefined) return { locale, from: "infer" };
	}

	// Step 3: nothing was found.
	return { locale: config.defaultLocale, from: "default" };
}
