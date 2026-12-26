import type { AnyRouter } from "@tanstack/react-router";

import type { I18nSetup } from "./setup-i18n.ts";

/**
 * Gives the folder of the app in its site, which is the `basepath` of TanStack.
 *
 * @param router - The router of the app
 * @returns `/shop`, or nothing when the app is the whole site
 */
function folderOf(router: AnyRouter): string {
	// "shop", "/shop" and "/shop/" are the same for TanStack.
	const name = router.basepath.replace(/^\//u, "").replace(/\/$/u, "");
	return name === "" ? "" : `/${name}`;
}

/**
 * Reads the URL in the address bar, without the folder of the app.
 *
 * **Example** (An app in `/shop`, at `/shop/fr/about?page=2`)
 *
 * ```ts
 * readUrl(router); // => "/fr/about?page=2"
 * ```
 *
 * @internal
 * @param router - The router of the app
 * @returns The URL, as routing reads it
 */
function readUrl(router: AnyRouter): string {
	const folder = folderOf(router);
	const { href } = router.history.location;
	return href.startsWith(folder) ? href.slice(folder.length) || "/" : href;
}

/**
 * Shows the same page with the URL of the language, without a new entry for the back button.
 *
 * TanStack does not do it by itself: "/about" and "/fr/about" are the same page for it, so it sees no change.
 *
 * **Example** (A reader of French who opened "/about?page=2")
 *
 * ```ts
 * await i18n.setLocale("fr");
 * replaceUrl(router); // the browser shows "/fr/about?page=2"
 * ```
 *
 * @internal
 * @param router - The router of the app
 */
function replaceUrl(router: AnyRouter): void {
	const { history, latestLocation } = router;
	// The same page, search and hash, written again with our rewrite. `publicHref` is what the browser shows.
	const { publicHref } = router.buildLocation({
		hash: true,
		params: true,
		search: true,
		to: latestLocation.pathname,
	});
	if (publicHref !== history.location.href) {
		history.replace(publicHref, history.location.state);
	}
}

/**
 * Starts the app in the language of the reader. Only for a browser.
 *
 * **Example** (French is saved, and `/about` is opened)
 *
 * ```ts
 * await startLocale({ router, i18n, routing });
 *
 * i18n.locale; // => "fr"
 * window.location.pathname; // => "/fr/about"
 * ```
 *
 * @internal
 * @param setup - The router, the i18n and the routing of the app
 * @returns When the messages are there. It never fails.
 */
export async function startLocale(setup: I18nSetup): Promise<void> {
	const { i18n, router, routing } = setup;

	// "/about?page=2"
	const opened = readUrl(router);

	// Keeps the language of the first URL, such as "/fr/about", so it is still there after a reload of "/about".
	const saveUrlLocale = async (url: string): Promise<void> => {
		// What the reader would get without it: "/about" gives the saved language, or the one of the browser.
		const { path } = routing.delocalizeUrl(url);
		const usual = await routing.client.findLocale(path);
		// Read now and not before, because the reader may have changed it while a slow place answered.
		const { locale } = i18n;
		if (usual.locale !== locale) await routing.client.changeLocale(url, locale);
	};

	// Finds the language of the reader, and downloads its messages.
	// "/fr/about" is French. For "/about", the saved language and the browser are asked.
	const { from, locale } = await routing.client.findLocale(opened);
	await i18n.setLocale(locale);
	if (from === "url") {
		// Not waited for: the page is shown at once.
		void saveUrlLocale(opened);
	} else {
		// The URL had no language, so it gets the one that was found: "/about" becomes "/fr/about".
		replaceUrl(router);
	}
}
