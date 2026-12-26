import type { I18n } from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import {
	type AnyRouter,
	composeRewrites,
	type LocationRewrite,
} from "@tanstack/react-router";

/** What {@link setupI18n} connects. */
export type I18nSetup<Locale extends string> = {
	/** The router of the app, from `createRouter`. */
	readonly router: AnyRouter;
	/** The language and the messages, from `createI18n`. */
	readonly i18n: Pick<I18n<Locale>, "locale">;
	/** The languages in the URL, from `defineRouting`. */
	readonly routing: Pick<Routing<Locale>, "delocalizeUrl" | "localizeUrl">;
};

/**
 * Copies a URL with another path. The query and the hash stay.
 *
 * @param url - The URL to copy. It is not changed.
 * @param path - The new path, such as `/fr/about`.
 * @returns The copy.
 * @example
 * ```ts
 * withPath(new URL("https://shop.test/about?page=2"), "/fr/about"); // => "https://shop.test/fr/about?page=2"
 * ```
 * @internal
 */
function withPath(url: URL, path: string): URL {
	const copy = new URL(url);
	copy.pathname = path;
	return copy;
}

/**
 * Puts the language in every URL of a TanStack router. `Link`, `useNavigate` and `redirect` are used as usual, and
 * the routes have no language in their path.
 *
 * @param setup - The router, the i18n and the routing of the app.
 * @example
 * ```tsx
 * const router = createRouter({ routeTree });
 * setupI18n({ router, i18n, routing });
 *
 * // In French, this link goes to "/fr/about", which opens the route "/about".
 * <Link to="/about">{t("about")}</Link>
 * ```
 */
export function setupI18n<Locale extends string>(
	setup: I18nSetup<Locale>,
): void {
	const { i18n, router, routing } = setup;

	const localized: LocationRewrite = {
		// From the browser to the router: "/fr/about" opens the route "/about".
		input: ({ url }) => withPath(url, routing.delocalizeUrl(url.pathname).path),
		// From the router to the browser: in French, "/about" is shown as "/fr/about".
		// The language is read each time, because the reader can change it.
		output: ({ url }) =>
			withPath(url, routing.localizeUrl(url.pathname, i18n.locale)),
	};

	// The app can have a rewrite too, such as "/about" shown as "/about-us". Ours is the first to read a URL and the
	// last to write one, so theirs never sees a language: "/about" becomes "/about-us", then "/fr/about-us".
	const { rewrite } = router.options;
	router.update({
		...router.options,
		rewrite: rewrite ? composeRewrites([localized, rewrite]) : localized,
	});
}
