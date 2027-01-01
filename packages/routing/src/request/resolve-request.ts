import { findLocale, type LocaleSettings } from "../locale/find-locale.ts";
import type { RoutingRequest } from "../locale/locale.types.ts";
import { saveServerLocale } from "../locale/server-persistence.ts";
import type {
	LocalizedUrls,
	DelocalizedParts,
} from "../urls/localized-urls.ts";
import { isPageRequest } from "./is-page-request.ts";
import { type ResolvedUrl, resolveUrl } from "./resolve-url.ts";

/**
 * The language of a request, its page, and where to send the reader.
 *
 * **Example** (Answering a request by hand)
 *
 * ```ts
 * function answer({ locale, redirect, cookies }: ResolvedRequest): Response {
 * 	const headers = new Headers();
 * 	for (const cookie of cookies) headers.append("set-cookie", cookie);
 * 	if (redirect === undefined) {
 * 		return new Response(`A page in ${locale}`, { headers });
 * 	}
 * 	headers.set("location", redirect);
 * 	headers.set("cache-control", "no-store");
 * 	return new Response(null, { status: 307, headers });
 * }
 * ```
 *
 * @template Locale - Locales of the app
 */
export type ResolvedRequest<Locale extends string = string> =
	ResolvedUrl<Locale> & {
		/** The `Set-Cookie` headers to send, which save the language of the URL. Often none. */
		readonly cookies: readonly string[];
	};

/**
 * Finds the language of a request, and where to send the reader.
 *
 * **Example** (A reader who chose French opens a page without a language)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const { redirect } = await defineRouting({ config }).server.resolveRequest({
 * 	url: "https://shop.test/about",
 * 	method: "GET",
 * 	headers: new Headers({ cookie: "LOCALE=fr" }),
 * });
 *
 * redirect; // => "/fr/about"
 * ```
 *
 * @internal
 * @param request - The request
 * @param page - Page parsed when selecting the path settings
 * @param settings - Providers and policy for this canonical path
 * @param urls - Rules for canonical redirects
 * @returns The language, the page, the redirect, and the cookies
 */
export async function resolveRequest<Locale extends string>(
	request: RoutingRequest,
	page: DelocalizedParts<Locale>,
	settings: LocaleSettings<Locale>,
	urls: LocalizedUrls<Locale>,
): Promise<ResolvedRequest<Locale>> {
	const { canHaveLocale, locale, path, rest } = page;

	// Resources and prefetched translations must not change the reader's preference.
	const prefetch = request.headers.get("sec-purpose")?.includes("prefetch");
	if (!isPageRequest(request) || (prefetch && locale !== undefined)) {
		const found = await findLocale(settings, locale, { request });
		return {
			...found,
			path: path + rest,
			redirect: undefined,
			cookies: [],
			isIgnored: !canHaveLocale,
		};
	}

	const preference = await findLocale(settings, undefined, { request });
	let cookies: readonly string[] = [];
	const resolved = await resolveUrl(page, urls, preference, async (chosen) => {
		const saved = await saveServerLocale(
			settings.config,
			settings.persist,
			chosen,
			request,
		);
		({ cookies } = saved);
		return saved.isSaved;
	});
	return { ...resolved, cookies };
}
