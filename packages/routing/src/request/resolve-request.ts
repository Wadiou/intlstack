import type { Config } from "intlstack";

import type {
	FoundLocale,
	RoutingRequest,
	Persist,
} from "../locale/locale.types.ts";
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
 * const { redirect } = await defineRouting({ config }).resolveRequest({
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
 * @param tools - What the app has
 * @param tools.config - Its config
 * @param tools.persist - The places that keep a language
 * @param tools.urls - Puts a language in a URL, and takes it out
 * @param tools.findLocale - Finds the language of the request, from the one of its URL
 * @returns The language, the page, the redirect, and the cookies
 */
export async function resolveRequest<Locale extends string>(
	request: RoutingRequest,
	page: DelocalizedParts<Locale>,
	tools: {
		readonly config: Config<Locale>;
		readonly persist: readonly Persist[];
		readonly urls: LocalizedUrls<Locale>;
		readonly findLocale: (
			urlLocale: Locale | undefined,
		) => Promise<FoundLocale<Locale>>;
	},
): Promise<ResolvedRequest<Locale>> {
	const { config, findLocale, persist, urls } = tools;
	const { canHaveLocale, locale, path, rest } = page;

	// The language is only needed to answer, so nothing is saved, and the reader is sent nowhere:
	// - An image, a fetch or a form. Nobody opened a page.
	// - A page with a language that the browser loads in advance. The reader has not clicked, and may never do.
	const isAhead = request.headers.get("sec-purpose")?.includes("prefetch");
	const isOnlyAnswered =
		!isPageRequest(request) || (isAhead && locale !== undefined);
	if (isOnlyAnswered) {
		const found = await findLocale(locale);
		return {
			...found,
			path: path + rest,
			redirect: undefined,
			cookies: [],
			isIgnored: !canHaveLocale,
		};
	}

	// ["LOCALE=en; Path=/; …"], when the language of the URL is saved.
	let cookies: readonly string[] = [];
	const resolved = await resolveUrl(page, {
		urls,
		findLocale,
		saveLocale: async (chosen) => {
			const saved = await saveServerLocale(config, persist, chosen, request);
			({ cookies } = saved);
			return saved.isSaved;
		},
	});
	return { ...resolved, cookies };
}
