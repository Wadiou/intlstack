import type { Config } from "intlstack";
import { attempt } from "intlstack/utils";

import type { Persist, RoutingRequest } from "./locale.types.ts";

/**
 * Saves the locale for one request and collects its response cookies.
 *
 * **Example** (In a cookie)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const request = { url: "/fr/about", method: "GET", headers: new Headers() };
 *
 * await saveServerLocale(config, [cookie()], "fr", request);
 * // => { cookies: ["LOCALE=fr; Path=/; Max-Age=31536000; SameSite=Lax"], isSaved: true }
 * ```
 *
 * @internal
 * @param config - Config of the app
 * @param providers - Configured preference providers
 * @param locale - The language to save
 * @param request - The request it comes from
 * @returns The `Set-Cookie` headers to send, and whether every provider succeeded
 */
export async function saveServerLocale<Locale extends string>(
	config: Config<Locale>,
	providers: readonly Persist[],
	locale: Locale,
	request: RoutingRequest,
): Promise<{ readonly cookies: readonly string[]; readonly isSaved: boolean }> {
	// Each request owns its response headers, even when the providers are shared.
	const cookies: string[] = [];
	let isSaved = true;
	for (const { server } of providers) {
		if (server === false) continue;
		const didWrite = await attempt(config, "PERSIST_FAILED", async () => {
			// Publish this provider's headers only once its write succeeds.
			const pending: string[] = [];
			await server.write(locale, {
				request,
				setCookie: (cookie) => pending.push(cookie),
			});
			cookies.push(...pending);
			return true;
		});
		if (!didWrite) isSaved = false;
	}

	return { cookies, isSaved };
}
