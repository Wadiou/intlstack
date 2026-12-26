import type { Routing } from "@intlstack/routing";
import { type NextRequest, NextResponse } from "next/server.js";

/**
 * Creates the step of `proxy.ts` that sends each reader to the page of their locale, and saves the locale.
 *
 * **Details**
 *
 * The pages are in the folder `app/[locale]`. The rules are the ones of `routing.server.resolveRequest`.
 *
 * The file stays yours: run your own code before, or change the response after. Headers that you set on
 * `request.headers` before are given to the page.
 *
 * **Example** (Only the locale)
 *
 * ```ts
 * export const proxy = createI18nProxy(routing);
 *
 * // Not the files of Next, the API, or a file such as "/logo.png"
 * export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
 * ```
 *
 * **Example** (With your own code)
 *
 * ```ts
 * const i18n = createI18nProxy(routing);
 *
 * export async function proxy(request: NextRequest) {
 * 	if (isBlocked(request)) return new NextResponse(null, { status: 403 });
 *
 * 	const response = await i18n(request);
 * 	response.headers.set("x-frame-options", "DENY");
 * 	return response;
 * }
 * ```
 *
 * @template Locale - Locales of the app
 * @param routing - The routing of the app
 * @returns A function that takes the request, and gives a normal response of Next
 */
export function createI18nProxy<Locale extends string>(
	routing: Routing<Locale>,
): (request: NextRequest) => Promise<NextResponse> {
	return async (request) => {
		const { headers, method, nextUrl } = request;

		// 1. Finds the locale, the page, and the URL it should have.
		// "/about", and "fr" is saved => { locale: "fr", path: "/about", redirect: "/fr/about", cookies: [] }
		// "/fr/about", and nothing is saved => { locale: "fr", path: "/about", cookies: ["LOCALE=fr; Path=/; …"] }
		const { cookies, isIgnored, locale, path, redirect } =
			await routing.server.resolveRequest({
				headers,
				method,
				// `nextUrl` has no `basePath`: "/shop/about" => "/about"
				url: nextUrl.pathname + nextUrl.search,
			});

		// 2. Where to go: another URL, or the page in the folder `app/[locale]`: "/about" => "/en/about"
		// Only the path changes. A copy of `nextUrl` keeps the query, and adds the `basePath` again.
		const target = nextUrl.clone();
		// An ignored path, such as "/api/users", is not in that folder.
		const page = isIgnored ? path : `/${locale}${path}`;
		target.pathname = pathOf(redirect ?? page);

		// 307 is temporary, so the browser asks again after the reader changes locale. A cache shared by all readers must
		// not keep it, or everyone would go to French.
		const response = redirect
			? NextResponse.redirect(target, {
					status: 307,
					headers: { "cache-control": "no-store" },
				})
			: showPage(request, target);

		// 3. Saves the locale, when it is new.
		for (const cookie of cookies) response.headers.append("set-cookie", cookie);

		return response;
	};
}

/**
 * Shows the page of a URL. The reader still sees the URL they opened.
 *
 * **Example** (The reader opened `/about`)
 *
 * ```ts
 * showPage(request, target); // shows "/en/about", and the browser still says "/about"
 * ```
 *
 * @internal
 * @param request - The request of the reader
 * @param target - The URL of the page, in the folder `app/[locale]`
 * @returns The response that tells Next which page to render
 */
function showPage(
	request: NextRequest,
	target: NextRequest["nextUrl"],
): NextResponse {
	// Gives the page these headers, with the ones the app added before this step.
	const init = { request: { headers: request.headers } };

	// "/fr/about" is already the page.
	return target.pathname === request.nextUrl.pathname
		? NextResponse.next(init)
		: NextResponse.rewrite(target, init);
}

/**
 * Removes the query and hash of a URL.
 *
 * **Example** (A page with a query)
 *
 * ```ts
 * pathOf("/fr/about?page=2"); // => "/fr/about"
 * ```
 *
 * @internal
 * @param url - The URL, without its origin
 * @returns The path
 */
function pathOf(url: string): string {
	return url.replace(/[?#].*$/u, "");
}
