import type { RegisteredI18n, RegisteredLocale } from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import {
	type AnyRouter,
	composeRewrites,
	type LocationRewrite,
} from "@tanstack/react-router";

import { createWrap } from "./create-wrap.ts";

/**
 * What {@link setupI18n} connects.
 *
 * **Example** (The three parts of an app)
 *
 * ```ts
 * const setup: I18nSetup = { router: createRouter({ routeTree }), i18n, routing };
 * ```
 */
export type I18nSetup = {
	/** The router of the app, from `createRouter`. */
	readonly router: AnyRouter;
	/** The language and the messages, from `createI18n`. */
	readonly i18n: RegisteredI18n;
	/** The languages in the URL, from `defineRouting`. */
	readonly routing: Routing<RegisteredLocale>;
};

/**
 * Copies a URL with another path. The query and the hash stay.
 *
 * **Example** (Adding a language)
 *
 * ```ts
 * withPath(new URL("https://shop.test/about?page=2"), "/fr/about"); // => "https://shop.test/fr/about?page=2"
 * ```
 *
 * @internal
 * @param url - The URL to copy, which is not changed
 * @param path - The new path
 * @returns The copy
 */
function withPath(url: URL, path: string): URL {
	const copy = new URL(url);
	copy.pathname = path;
	return copy;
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
 * Connects the languages of an app to its TanStack router.
 *
 * **Details**
 *
 * - `Link`, `useNavigate` and `redirect` are used as usual, and their URLs have the language. The routes have none.
 * - The app starts in the language of the URL, then the saved one, then the one of the browser, then the default one.
 * - `useTranslations` and the other hooks work in every page, without an `I18nProvider`.
 *
 * **Example** (A link with the language of the reader)
 *
 * ```tsx
 * const router = createRouter({ routeTree });
 * setupI18n({ router, i18n, routing });
 *
 * // In French, this link goes to "/fr/about", which opens the route "/about".
 * <Link to="/about">{t("about")}</Link>
 * ```
 *
 * @param setup - The router, the i18n and the routing of the app
 */
export function setupI18n(setup: I18nSetup): void {
	const { i18n, router, routing } = setup;
	// What the app already has. Both are kept.
	const { rewrite, Wrap: AppWrap } = router.options;

	// The URL that the reader opens, such as "/fr/about". It has no basepath: TanStack takes it out before.
	let opened: URL | undefined;
	const localized: LocationRewrite = {
		// From the browser to the router: "/fr/about" opens the route "/about".
		input: ({ url }) => {
			opened ??= url;
			return withPath(url, routing.delocalizeUrl(url.pathname).path);
		},
		// From the router to the browser: in French, "/about" is shown as "/fr/about".
		// The language is read each time, because the reader can change it.
		output: ({ url }) =>
			withPath(url, routing.localizeUrl(url.pathname, i18n.locale)),
	};

	// Keeps the language of the first URL, such as "/fr/about", so it is still there after a reload of "/about".
	const saveUrlLocale = async (url: URL): Promise<void> => {
		// What the reader would get without it: "/about" gives the saved language, or the one of the browser.
		const { path } = routing.delocalizeUrl(url);
		const usual = await routing.client.findLocale(path);
		// Read now and not before, because the reader may have changed it while a slow place answered.
		const { locale } = i18n;
		if (usual.locale !== locale) await routing.client.changeLocale(url, locale);
	};

	// Finds the language of the reader, and downloads its messages.
	const startLocale = async (): Promise<void> => {
		// "/fr/about" is French. For "/about", the saved language and the browser are asked.
		const { from, locale } = await routing.client.findLocale(opened ?? "/");
		await i18n.setLocale(locale);
		if (from !== "url") {
			// The URL had no language, so it gets the one that was found: "/about" becomes "/fr/about".
			replaceUrl(router);
		} else if (opened) {
			// Not waited for: the page is shown at once.
			void saveUrlLocale(opened);
		}
	};

	// TanStack reads the first URL again here, with our rewrite, so `opened` is known after this.
	router.update({
		...router.options,
		// The app can have a rewrite too, such as "/about" shown as "/about-us". Ours is the first to read a URL and
		// the last to write one, so theirs never sees a language: "/about" becomes "/about-us", then "/fr/about-us".
		rewrite: rewrite ? composeRewrites([localized, rewrite]) : localized,
	});

	// A server has no browser to ask. There, the language comes from the request.
	const ready = router.isServer ? undefined : startLocale();
	router.options.Wrap = createWrap({ AppWrap, i18n, ready });
}
