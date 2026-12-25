import type {
	FoundLocale,
	IncomingRequest,
	RoutingRequest,
} from "../locale/locale.types.ts";
import type { LocalizedUrls } from "../urls/localized-urls.ts";
import { isPageRequest } from "./is-page-request.ts";

/**
 * The language of a request, its page, and where to send the reader.
 *
 * **Example** (Answering a request by hand)
 *
 * ```ts
 * function answer({ locale, redirect }: ResolvedRequest): Response {
 * 	if (redirect === undefined) return new Response(`A page in ${locale}`);
 * 	const headers = { location: redirect, "cache-control": "no-store" };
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
 * @param fullPath - Its URL, without the host
 * @param urls - Puts a language in a URL, and takes it out
 * @param findPreferred - Finds the language that a request has without its URL
 * @returns The language, the page, and the redirect
 */
export async function resolveRequest<Locale extends string>(
	request: IncomingRequest,
	fullPath: string,
	urls: LocalizedUrls<Locale>,
	findPreferred: (request: RoutingRequest) => Promise<FoundLocale<Locale>>,
): Promise<ResolvedRequest<Locale>> {
	// Step 1: read the URL. "/fr/about?page=2" is in "fr", its path is "/about", and its rest is "?page=2".
	const url = urls.delocalize(fullPath);

	// Step 2: find the language. The one in the URL wins. "/about" has none, so the cookie and the browser are asked.
	const preferred = await findPreferred(request);
	const found: FoundLocale<Locale> =
		url.locale === undefined ? preferred : { locale: url.locale, from: "url" };

	// Step 3: write the URL as it should be. "/about" in French is "/fr/about", and "/en/about" is "/about".
	const target = urls.localize(url.path, found.locale);

	// Step 4: is there a reason to stay?
	// The URL is already right. An ignored path, such as "/api/users", always is.
	const isRight = isSamePath(target, url.pathname);
	// "/en/about" would become "/about". With a French cookie, that leads back to French. So the reader stays.
	const losesLocale =
		urls.delocalize(target).locale === undefined &&
		preferred.locale !== found.locale;
	const stays = isRight || losesLocale || !isPageRequest(request);

	return {
		...found,
		path: url.path + url.rest,
		redirect: stays ? undefined : target + url.rest,
	};
}
