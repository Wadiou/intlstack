import {
	I18nProvider,
	type RegisteredI18n,
	type RegisteredLocale,
} from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import {
	type AnyRouter,
	composeRewrites,
	type LocationRewrite,
} from "@tanstack/react-router";
import { createElement, type ReactElement, type ReactNode } from "react";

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
 * Connects the languages of an app to its TanStack router.
 *
 * **Details**
 *
 * - `Link`, `useNavigate` and `redirect` are used as usual, and their URLs have the language. The routes have none.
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

	const localized: LocationRewrite = {
		// From the browser to the router: "/fr/about" opens the route "/about".
		input: ({ url }) => withPath(url, routing.delocalizeUrl(url.pathname).path),
		// From the router to the browser: in French, "/about" is shown as "/fr/about".
		// The language is read each time, because the reader can change it.
		output: ({ url }) =>
			withPath(url, routing.localizeUrl(url.pathname, i18n.locale)),
	};

	// TanStack puts this around the whole app: <I18nProvider><AppWrap>pages</AppWrap></I18nProvider>.
	// The provider is outside, so the Wrap of the app can translate too.
	const Wrap = ({ children }: { readonly children: ReactNode }): ReactElement =>
		createElement(
			I18nProvider,
			{ i18n },
			AppWrap ? createElement(AppWrap, undefined, children) : children,
		);

	router.update({
		...router.options,
		// The app can have a rewrite too, such as "/about" shown as "/about-us". Ours is the first to read a URL and
		// the last to write one, so theirs never sees a language: "/about" becomes "/about-us", then "/fr/about-us".
		rewrite: rewrite ? composeRewrites([localized, rewrite]) : localized,
		Wrap,
	});
}
