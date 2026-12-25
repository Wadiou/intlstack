import type { Config } from "intlstack";
import { attempt } from "intlstack";

import type { Persist, RoutingRequest } from "./locale.types.ts";

/**
 * Saves a language in every place that is on the server.
 *
 * **Example** (In a cookie)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const request = { url: "/fr/about", headers: new Headers() };
 *
 * await saveLocale(config, [cookie()], "fr", request);
 * // => { cookies: ["LOCALE=fr; Path=/; Max-Age=31536000; SameSite=Lax"], isSaved: true }
 * ```
 *
 * @internal
 * @param config - Config of the app
 * @param persist - The places
 * @param locale - The language to save
 * @param request - The request it comes from
 * @returns The `Set-Cookie` headers to send, and whether every place saved it
 */
export async function saveLocale<Locale extends string>(
	config: Config<Locale>,
	persist: readonly Persist[],
	locale: Locale,
	request: RoutingRequest,
): Promise<{ readonly cookies: readonly string[]; readonly isSaved: boolean }> {
	// A place that is a cookie adds its header here: ["LOCALE=fr; Path=/; …"].
	const cookies: string[] = [];
	const setCookie = (cookie: string) => {
		cookies.push(cookie);
	};

	let isSaved = true;
	for (const { server } of persist) {
		// Only in the browser, such as its storage.
		if (server === false) continue;
		// True when it is written, and undefined when the place fails. The next places are still tried.
		const isWritten = await attempt(config, "PERSIST_FAILED", async () => {
			await server.write(locale, { request, setCookie });
			return true;
		});
		if (!isWritten) isSaved = false;
	}
	return { cookies, isSaved };
}
