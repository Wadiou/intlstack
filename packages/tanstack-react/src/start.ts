import type { Routing } from "@intlstack/routing";
import { createMiddleware } from "@tanstack/react-start";

/**
 * Adds cookies to a response, and keeps the ones it has.
 *
 * **Example** (A page that already saves the cart)
 *
 * ```ts
 * const page = new Response("page", { headers: { "set-cookie": "cart=1" } });
 *
 * addCookies(page, ["LOCALE=fr"]).headers.getSetCookie(); // => ["cart=1", "LOCALE=fr"]
 * ```
 *
 * @internal
 * @param response - The response of the page
 * @param cookies - The `Set-Cookie` headers to add
 * @returns A copy with the cookies
 */
function addCookies(response: Response, cookies: readonly string[]): Response {
	// A copy, because the headers of some responses cannot change, such as the ones `fetch` gives.
	const copy = new Response(response.body, response);

	for (const cookie of cookies) copy.headers.append("set-cookie", cookie);

	return copy;
}

/**
 * Sends each reader to the URL of their locale, and saves the locale. For the server of TanStack Start.
 *
 * **Details**
 *
 * The rules are the ones of `routing.server.resolveRequest`. An image, a fetch or a form is left as it is.
 *
 * **Example** (In `src/start.ts`)
 *
 * ```ts
 * export const startInstance = createStart(() => ({
 * 	requestMiddleware: [i18nMiddleware(routing)],
 * }));
 *
 * // French is saved: "/about" redirects to "/fr/about"
 * // Nothing is saved: "/fr/about" shows the page, and saves "fr"
 * ```
 *
 * @template Locale - Locales of the app
 * @param routing - The routing of the app
 * @returns The middleware, for `requestMiddleware`
 */
export function i18nMiddleware<Locale extends string>(
	routing: Routing<Locale>,
) {
	return createMiddleware().server(async ({ next, request }) => {
		// 1. Finds the locale of the request, and the URL it should have.
		// `redirect` is undefined when the URL is already correct, and for an image, a fetch or a form.
		// `cookies` is empty when there is nothing new to save.
		//
		// "/about", and "fr" is saved => { locale: "fr", redirect: "/fr/about", cookies: [] }
		// "/fr/about", and nothing is saved => { locale: "fr", redirect: undefined, cookies: ["LOCALE=fr; Path=/; …"] }
		//
		// The other places of `persist`, such as a database, are already saved here. A cookie is not: a server can only
		// save it by sending it with the response.
		const { cookies, locale, redirect } =
			await routing.server.resolveRequest(request);

		// 2. The URL is not the right one: "/about" => "/fr/about". `next` is not called, so the page is not rendered.
		if (redirect !== undefined) {
			const response = new Response(null, {
				// 307 is a temporary redirect: the browser asks again the next time. With 301, a permanent one, it would
				// remember "/about" => "/fr/about", even after the reader changes to English.
				status: 307,
				headers: {
					// Where the browser goes: "/fr/about?page=2"
					location: redirect,
					// It depends on the reader. A cache shared by all readers, such as a CDN, must not keep it, or it would send
					// everyone to French.
					"cache-control": "no-store",
				},
			});

			return addCookies(response, cookies);
		}

		// 3. The URL is right: Start renders the page. `context` is how a middleware gives a value to what runs after it, so
		// the app and its server functions can read this locale.
		const result = await next({ context: { locale } });

		// Nothing to save: the response of the page is sent as it is.
		if (cookies.length === 0) return result;

		// Otherwise the same response is sent, with "LOCALE=fr" added.
		return { ...result, response: addCookies(result.response, cookies) };
	});
}
