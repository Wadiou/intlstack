import type { AnyRouter } from "@tanstack/react-router";

import type { I18nSetup } from "./setup-i18n.ts";

/**
 * Gives the `basepath` of the router, ready to put before a URL.
 *
 * **Example** (With and without a `basepath`)
 *
 * ```ts
 * getBasepath(createRouter({ routeTree })); // => "", the default
 * getBasepath(createRouter({ routeTree, basepath: "/shop" })); // => "/shop"
 * getBasepath(createRouter({ routeTree, basepath: "shop/" })); // => "/shop"
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @returns The `basepath`, or `""` when there is none
 */
function getBasepath(router: AnyRouter): string {
	// "/shop/" => "shop", and the default "/" => ""
	const name = router.basepath.replace(/^\//u, "").replace(/\/$/u, "");
	// "shop" => "/shop"
	return name === "" ? "" : `/${name}`;
}

/**
 * Reads the current URL, without the `basepath`.
 *
 * **Example** (`basepath` is `/shop`)
 *
 * ```ts
 * readUrl(router); // "/shop/fr/about?page=2" => "/fr/about?page=2"
 * readUrl(router); // "/shop" => "/"
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @returns The locale, path, query and hash
 */
function readUrl(router: AnyRouter): string {
	// "/shop"
	const basepath = getBasepath(router);
	// "/shop/fr/about?page=2"
	const { href } = router.history.location;
	// "/fr/about?page=2"
	return href.startsWith(basepath) ? href.slice(basepath.length) || "/" : href;
}

/**
 * Changes the current URL, without a reload or a new history entry. Adds the `basepath`.
 *
 * **Example** (`basepath` is `/shop`)
 *
 * ```ts
 * replaceUrl(router, "/fr/about"); // the browser shows "/shop/fr/about"
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @param url - The URL, without the `basepath`
 */
function replaceUrl(router: AnyRouter, url: string): void {
	const { history } = router;
	// "/shop" + "/fr/about" => "/shop/fr/about"
	const href = getBasepath(router) + url;
	// The state from `<Link state={{ from: "cart" }}>`. `replace` removes it unless it is passed again.
	const { state } = history.location;
	// Replaces "/shop/about" in the history, so the back button does not return to it.
	history.replace(href, state);
}

/**
 * Finds the locale when the app opens, saves it if needed, loads its messages and corrects the URL. Browser only.
 *
 * **Example** (Saved locale is `fr`, current URL is `/about`)
 *
 * ```ts
 * await startLocale({ router, i18n, routing });
 *
 * i18n.locale; // => "fr"
 * window.location.pathname; // => "/fr/about"
 * ```
 *
 * **Example** (Saved locale is `fr`, current URL is `/en/about`)
 *
 * ```ts
 * await startLocale({ router, i18n, routing });
 *
 * i18n.locale; // => "en", and "en" is saved
 * window.location.pathname; // => "/about"
 * ```
 *
 * @internal
 * @param setup - The router, i18n and routing
 * @returns Resolves when all of it is done. Never rejects.
 */
export async function startLocale(setup: I18nSetup): Promise<void> {
	const { i18n, router, routing } = setup;

	// "/about?page=2"
	const url = readUrl(router);
	// { locale: "fr", redirect: "/fr/about?page=2" }. Also saves the locale when needed.
	const { locale, redirect } = await routing.client.resolveUrl(url);
	// Loads the messages of "fr".
	await i18n.setLocale(locale);
	// Undefined when the URL is already correct.
	if (redirect !== undefined) replaceUrl(router, redirect);
}

/**
 * Updates the URL and saves the locale each time `setLocale` changes it. Browser only.
 *
 * **Example** (Current URL is `/about?page=2`)
 *
 * ```ts
 * followLocale({ router, i18n, routing });
 * await i18n.setLocale("fr"); // the URL is "/fr/about?page=2", and "fr" is saved
 * ```
 *
 * @internal
 * @param setup - The router, i18n and routing
 */
export function followLocale(setup: I18nSetup): void {
	const { i18n, router, routing } = setup;
	let current = i18n.locale;

	i18n.subscribe(() => {
		const { locale } = i18n;
		// Also called when a download starts. The locale is still the old one then.
		if (locale === current) return;
		current = locale;

		// "/about?page=2"
		const url = readUrl(router);
		// The same without its locale, if it has one: "/en/about?page=2" => "/about?page=2"
		const { path } = routing.delocalizeUrl(url);
		// TanStack caches the URL of each link, such as "/about". `update` clears that cache, so they become "/fr/about".
		router.update(router.options);
		// "/fr/about?page=2"
		replaceUrl(router, routing.localizeUrl(path, locale));
		// Saves "fr". Not awaited: a slow account must not delay the URL.
		void routing.client.changeLocale(url, locale);
	});
}
