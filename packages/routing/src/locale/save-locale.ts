import type { Config } from "intlstack";
import { attempt } from "intlstack/utils";

import type { Persist, PersistClient, RoutingRequest } from "./locale.types.ts";

/**
 * Saves a language in every place that is on the server.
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
 * @param persist - The places
 * @param locale - The language to save
 * @param request - The request it comes from
 * @returns The `Set-Cookie` headers to send, and whether every place saved it
 */
export async function saveServerLocale<Locale extends string>(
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

/**
 * Keep writes ordered for each browser provider shared by this router's paths.
 * @param config - Reports provider failures
 * @returns Reads and writes that wait only for the same provider
 */
export function createClientPersistence<Locale extends string>(
	config: Config<Locale>,
) {
	const writes = new WeakMap<PersistClient, Promise<unknown>>();

	const read = async (client: PersistClient) => {
		await writes.get(client);
		return client.read();
	};

	const save = async (persist: readonly Persist[], locale: Locale) => {
		const results = await Promise.all(
			persist.map(({ client }) => {
				if (!client) return true;
				const previous = writes.get(client);
				const result = attempt(config, "PERSIST_FAILED", async () => {
					await previous;
					await client.write(locale);
					return true;
				});
				// A throwing error hook rejects this caller without blocking future writes.
				writes.set(
					client,
					result.catch(() => false),
				);
				return result;
			}),
		);
		return results.every(Boolean);
	};

	return { read, save };
}
