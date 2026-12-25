import type { Config } from "intlstack";

import type {
	FoundLocale,
	RoutingRequest,
	Persist,
} from "../locale/locale.types.ts";
import { saveServerLocale } from "../locale/save-locale.ts";
import type { LocalizedUrls } from "../urls/localized-urls.ts";
import { isPageRequest } from "./is-page-request.ts";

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
	FoundLocale<Locale> & {
		/** The page without its language, with its query. */
		readonly path: string;
		/**
		 * Where to send the reader, or undefined to show the page.
		 *
		 * Send it with the status 307, and tell caches not to store it: it is only right for this reader.
		 */
		readonly redirect: string | undefined;
		/** The `Set-Cookie` headers to send, which save the language of the URL. Often none. */
		readonly cookies: readonly string[];
	};

/**
 * Compares two paths. The last slash does not count, because the framework decides it. If it did, a reader could be
 * sent from `/fr` to `/fr/` and back, without end.
 *
 * @param one - A path
 * @param other - Another path
 * @returns Whether they are the same page
 */
function isSamePath(one: string, other: string): boolean {
	return one.replace(/\/$/u, "") === other.replace(/\/$/u, "");
}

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
 * @param tools - What the app has
 * @param tools.config - Its config
 * @param tools.persist - The places that keep a language
 * @param tools.urls - Puts a language in a URL, and takes it out
 * @param tools.detectLocale - Finds the language that a request has without its URL
 * @returns The language, the page, the redirect, and the cookies
 */
export async function resolveRequest<Locale extends string>(
	request: RoutingRequest,
	tools: {
		readonly config: Config<Locale>;
		readonly persist: readonly Persist[];
		readonly urls: LocalizedUrls<Locale>;
		readonly detectLocale: () => Promise<FoundLocale<Locale>>;
	},
): Promise<ResolvedRequest<Locale>> {
	const { config, detectLocale, persist, urls } = tools;

	// The comments follow one reader. English is the default language, and has no prefix. The reader saved French
	// before, and now opens "/en/about?page=2".

	// True: they open a page. False for an image, a fetch or a form.
	const opensPage = isPageRequest(request);

	// { pathname: "/en/about", locale: "en", path: "/about", rest: "?page=2" }
	const url = urls.delocalize(request.url);
	// "/about?page=2": the page, without its language.
	const path = url.path + url.rest;

	// Gives the right URL of this page in a language, or undefined when the reader is already there.
	// - redirectFor("en") is "/about?page=2", because English has no prefix.
	// - redirectFor("fr") is "/fr/about?page=2".
	const redirectFor = (locale: Locale) => {
		// "/about" for "en", and "/fr/about" for "fr".
		const target = urls.localize(url.path, locale);
		// The query is added back, so "?page=2" is not lost.
		return isSamePath(target, url.pathname) ? undefined : target + url.rest;
	};

	// Case 1: no language in the URL, such as "/about". Our reader has "en", so this is skipped.
	if (url.locale === undefined) {
		// The cookie is asked, then the browser: { locale: "fr", from: "persist" }.
		const found = await detectLocale();
		// "/about" goes to "/fr/about". An image never goes anywhere.
		const redirect = opensPage ? redirectFor(found.locale) : undefined;
		// Nothing to save: the language comes from what is saved, or is only a guess.
		return { ...found, path, redirect, cookies: [] };
	}

	// Case 2: a language in the URL. It wins, so our reader gets "en", and not the French they saved.
	const { locale } = url;
	const answer = { locale, from: "url", suggested: undefined, path } as const;

	// An image or a fetch stops here. Nobody chose a language, so nothing is saved, and no database is asked.
	// So does a page that the browser loads in advance: the reader has not clicked, and may never do.
	const isAhead = request.headers.get("sec-purpose")?.includes("prefetch");
	if (!opensPage || isAhead) {
		return { ...answer, redirect: undefined, cookies: [] };
	}

	// Step 1: which language would they get without the one in the URL? { locale: "fr", from: "persist" }
	const detected = await detectLocale();
	// False: they would get French, and the URL says English.
	const isKnown = detected.locale === locale;

	// Step 2: save English, because it is not known yet.
	// { cookies: ["LOCALE=en; Path=/; …"], isSaved: true }
	const { cookies, isSaved } = isKnown
		? { cookies: [], isSaved: true }
		: await saveServerLocale(config, persist, locale, request);

	// Step 3: the right URL. "/about?page=2", because English has no prefix.
	const redirect = redirectFor(locale);
	// True: "/about" does not say "en" anymore. False for "/FR/about", which only becomes "/fr/about".
	const losesLocale =
		redirect !== undefined && urls.delocalize(redirect).locale === undefined;

	// Step 4: would they still get English on "/about"? Yes, in two cases:
	// - They already did, before the URL said so.
	// - English was saved, and replaced another saved language. So we know that saving works for them.
	// If nothing was saved before, their browser may refuse cookies. Then "/about" could lead back to French.
	const keepsLocale = isKnown || (isSaved && detected.from === "persist");

	return {
		...answer,
		// "/en/about" in the default language, and nothing was chosen: another language can still be offered.
		// "/ar/about" was opened in Arabic, so nothing is.
		suggested: isKnown ? detected.suggested : undefined,
		// Our reader goes to "/about?page=2". Without step 4, they stay on "/en/about", so they can read English.
		redirect: losesLocale && !keepsLocale ? undefined : redirect,
		cookies,
	};
}
