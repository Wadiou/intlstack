import { IntlstackError, type RegisteredLocale } from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import { createMiddleware, getGlobalStartContext } from "@tanstack/react-start";

import { initLocale, syncLocale } from "./client-locale.ts";
import { connectRouter, type SetupI18nOptions } from "./setup-i18n.ts";
import { addCookies, getBasepath, removeBasepath } from "./utils.ts";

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
		// 1. Removes the basepath, because routing expects the locale first: "/shop/fr/about" => "/fr/about"
		// Start writes the basepath of the app here when it builds: "/shop", or "/" by default.
		const basepath = getBasepath({
			basepath: import.meta.env.TSS_ROUTER_BASEPATH ?? "/",
		});
		const { pathname, search } = new URL(request.url);
		// Undefined for a URL outside the app, such as "/shopping".
		const url = removeBasepath(pathname + search, basepath);

		// 2. Finds the locale of the request, and the URL it should have.
		// `redirect` is undefined when the URL is already correct, and for an image, a fetch or a form.
		// `cookies` is empty when there is nothing new to save.
		//
		// "/about", and "fr" is saved => { locale: "fr", redirect: "/fr/about", cookies: [] }
		// "/fr/about", and nothing is saved => { locale: "fr", redirect: undefined, cookies: ["LOCALE=fr; Path=/; …"] }
		//
		// The other places of `persist`, such as a database, are already saved here. A cookie is not: a server can only
		// save it by sending it with the response.
		const { cookies, locale, redirect } = await routing.server.resolveRequest({
			headers: request.headers,
			method: request.method,
			url: url ?? "/",
		});

		// 3. The URL is not the right one: "/about" => "/fr/about". `next` is not called, so the page is not rendered.
		// A URL outside the app is left as it is.
		if (redirect !== undefined && url !== undefined) {
			const response = new Response(null, {
				// 307 is a temporary redirect: the browser asks again the next time. With 301, a permanent one, it would
				// remember "/about" => "/fr/about", even after the reader changes to English.
				status: 307,
				headers: {
					// Where the browser goes: "/fr/about?page=2", or "/shop/fr/about?page=2" with a basepath
					location: basepath + redirect,
					// It depends on the reader. A cache shared by all readers, such as a CDN, must not keep it, or it would send
					// everyone to French.
					"cache-control": "no-store",
				},
			});

			return addCookies(response, cookies);
		}

		// 4. The URL is right: Start renders the page. `context` is how a middleware gives a value to what runs after it, so
		// the app and its server functions can read this locale.
		const result = await next({ context: { locale } });

		// Nothing to save: the response of the page is sent as it is.
		if (cookies.length === 0) return result;

		// Otherwise the same response is sent, with "LOCALE=fr" added.
		return { ...result, response: addCookies(result.response, cookies) };
	});
}

/**
 * What the server puts in the HTML for the browser. TanStack calls this "dehydrate", and reading it "hydrate".
 *
 * **Example** (A French page, in an app with its own data)
 *
 * ```ts
 * const data: HydrationData = { app: { cart: 1 }, isStatic: false, locale: "fr" };
 * ```
 *
 * @internal
 */
type HydrationData = {
	/** What the `dehydrate` option of the app returned, if it has one. */
	readonly app: unknown;
	/** The locale of the page. */
	readonly locale: RegisteredLocale;
	/** `true` for a file made by `vite build`, `false` for a page that a server rendered for this reader. */
	readonly isStatic: boolean;
};

/**
 * Gives the locale that `i18nMiddleware` found for this request. Server only.
 *
 * **Example** (The request is `/fr/about`)
 *
 * ```ts
 * getRequestLocale(); // => "fr"
 * ```
 *
 * @internal
 * @returns The locale of the request
 * @throws `NO_MIDDLEWARE` when `i18nMiddleware` is not in `requestMiddleware`
 */
function getRequestLocale(): RegisteredLocale {
	// { locale: "fr" }, which `i18nMiddleware` gave to `next`. Start keeps one for each request.
	const context = getGlobalStartContext() as
		| { readonly locale?: RegisteredLocale }
		| undefined;

	// The middleware is missing. Without this error, each page would be in the default locale, and "/fr/about" would
	// redirect to "/about" and back, forever.
	if (context?.locale === undefined) {
		throw new IntlstackError("NO_MIDDLEWARE", { detail: "i18nMiddleware" });
	}

	return context.locale;
}

/**
 * Adds i18n to the router of a TanStack Start app. Call it in `getRouter`, and wait for it.
 *
 * **Details**
 *
 * The server renders in the locale that `i18nMiddleware` found, and the browser starts in the same one. After that, it
 * works like the `setupI18n` of an app without Start.
 *
 * **Example** (In `src/router.tsx`)
 *
 * ```ts
 * export async function getRouter() {
 * 	const router = createRouter({ routeTree });
 * 	// Inside `getRouter`, so two readers never share one.
 * 	const i18n = createI18n({ config, messages });
 *
 * 	await setupI18n({ router, i18n, routing });
 * 	return router;
 * }
 * ```
 *
 * @param options - The router, i18n and routing
 * @returns Resolves when the messages of the request are loaded
 * @throws On a server: `NO_MIDDLEWARE`, or `LOAD_FAILED` when the messages do not load
 */
export async function setupI18n(options: SetupI18nOptions): Promise<void> {
	const { i18n, router } = options;

	// The options that the app gave to `createRouter`, if any. Ours call them too, so its own data still works.
	const { dehydrate, hydrate } = router.options;

	// 1. Adds the locale to links, and `I18nProvider` around the router. `undefined`: there is nothing to wait for,
	// because the locale is known before the first render.
	connectRouter(options, undefined);

	// `getRouter` runs on the server for each request, and once in the browser.
	if (router.isServer) {
		// 2. On the server: loads the messages of the request, so the HTML is already in "fr".
		const locale = getRequestLocale();
		await i18n.setLocale(locale);

		// When the download fails, i18n stays in "en", and `onError` was called. An English page at "/fr/about" would
		// redirect forever, so the request fails.
		if (i18n.locale !== locale) {
			throw new IntlstackError("LOAD_FAILED", { detail: locale });
		}

		// 3. TanStack calls this when the page is rendered, and puts the result in the HTML:
		// { app: …, isStatic: false, locale: "fr" }
		router.options.dehydrate = async (): Promise<HydrationData> => ({
			app: await dehydrate?.(),
			// TanStack sets `isPrerendering` while `vite build` writes "about.html".
			isStatic: router.options.isPrerendering === true,
			locale: i18n.locale,
		});

		return;
	}

	// 4. In the browser: TanStack calls this with the same data, before the first render. So React starts with the
	// texts that are already in the HTML.
	router.options.hydrate = async ({ app, isStatic, locale }: HydrationData) => {
		await i18n.setLocale(locale);
		await hydrate?.(app);

		// 5. A static page: "about.html" is in "en" for everyone, and no middleware read the cookie "LOCALE=fr".
		// So the browser reads it here.
		if (isStatic) {
			// TanStack emits "onRendered" when React has shown a page. Before that, the texts must stay in "en": React
			// compares them with the HTML, and reports an error when they differ.
			const unsubscribe = router.subscribe("onRendered", () => {
				// Stops listening, so this runs once: "onRendered" is also emitted for each next page.
				unsubscribe();

				// Finds "fr", loads its messages, and changes "/about" to "/fr/about". Then follows each `setLocale`.
				void initLocale(options).then(() => syncLocale(options));
			});

			return;
		}

		// 6. A page from a server is already in "fr". After that, each `setLocale` updates the URL and saves the locale.
		syncLocale(options);
	};
}
