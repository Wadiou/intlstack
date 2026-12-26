import type { AnyRouter, RouterHistory } from "@tanstack/react-router";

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
 * readUrl(router); // "/shopping" => undefined
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @returns The locale, path, query and hash. Undefined for a URL outside the `basepath`
 */
function readUrl(router: AnyRouter): string | undefined {
	// "/shop"
	const basepath = getBasepath(router);

	// "/shop/fr/about?page=2"
	const { href } = router.history.location;
	if (!href.startsWith(basepath)) return undefined;

	// "/fr/about?page=2"
	const rest = href.slice(basepath.length);
	if (rest.startsWith("/")) return rest;

	// "/shop" => "/", and "/shop?page=2" => "/?page=2". But "/shopping" only starts with the same letters.
	return /^(?:$|[?#])/u.test(rest) ? `/${rest}` : undefined;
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
 * Puts the current locale in the current URL, when it has another one.
 *
 * **Example** (The locale is `fr`)
 *
 * ```ts
 * correctUrl({ router, i18n, routing }); // "/about?page=2" => "/fr/about?page=2"
 * ```
 *
 * @internal
 * @param setup - The router, i18n and routing
 */
function correctUrl(setup: I18nSetup): void {
	const { i18n, router, routing } = setup;

	const url = readUrl(router);
	if (url === undefined) return;

	// "/about?page=2" => { locale: undefined, path: "/about?page=2" }
	const { locale, path } = routing.delocalizeUrl(url);

	// "/en/about" already says "en". It is not always changed to "/about", because the locale could be lost.
	if (locale === i18n.locale) return;

	// "/fr/about?page=2"
	const localized = routing.localizeUrl(path, i18n.locale);
	if (localized !== url) replaceUrl(router, localized);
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
	const { locale, redirect } = await routing.client.resolveUrl(url ?? "/");

	// Loads the messages of "fr".
	await i18n.setLocale(locale);

	// `redirect` is undefined when the URL is already correct.
	if (url !== undefined && redirect !== undefined) replaceUrl(router, redirect);
}

/**
 * Keeps the URL in the current locale, and saves the locale each time `setLocale` changes it. Browser only.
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

		// TanStack caches the URL of each link, such as "/about". A new `rewrite` object clears that cache, so they become
		// "/fr/about".
		const { options } = router;
		router.update({ ...options, rewrite: { ...options.rewrite } });

		// "/about?page=2" => "/fr/about?page=2"
		correctUrl(setup);

		// Saves "fr". Not awaited: a slow account must not delay the URL.
		void routing.client.changeLocale(readUrl(router) ?? "/", locale);
	});

	const history: RouterHistory = router.history;
	history.subscribe(({ action }) => {
		// A new page gets its URL from a link, so it is already correct.
		if (action.type === "PUSH" || action.type === "REPLACE") return;

		// The back button can open "/about", from before the locale was "fr". It becomes "/fr/about".
		correctUrl(setup);
	});
}
