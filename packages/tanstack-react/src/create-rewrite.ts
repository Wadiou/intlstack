import { composeRewrites, type LocationRewrite } from "@tanstack/react-router";

import { trimSlash } from "./basepath.ts";
import { getCurrentPath } from "./router-history.ts";
import type { SetupI18nOptions } from "./setup-i18n.ts";

/**
 * Copies a URL with another path. Keeps the query and hash.
 *
 * **Example** (Adding a locale)
 *
 * ```ts
 * replacePath(new URL("https://shop.test/about?page=2"), "/fr/about"); // => "https://shop.test/fr/about?page=2"
 * ```
 *
 * @internal
 * @param url - The URL to copy
 * @param path - The new path
 * @returns The copy
 */
function replacePath(url: URL, path: string): URL {
	const copy = new URL(url);
	copy.pathname = path;
	return copy;
}

/**
 * Ends a path with a slash only when another path does.
 *
 * **Example** (TanStack writes pages without a slash, unless the app sets `trailingSlash`)
 *
 * ```ts
 * copySlash("/en/about/", "/about"); // => "/en/about"
 * copySlash("/en/about", "/about/"); // => "/en/about/"
 * copySlash("/en", "/"); // => "/en"
 * ```
 *
 * @internal
 * @param path - The path to change
 * @param from - The path to copy the slash from. `/` alone does not count
 * @returns The path
 */
function copySlash(path: string, from: string): string {
	const hasSlash = from !== "/" && from.endsWith("/");
	return trimSlash(path) + (hasSlash ? "/" : "");
}

/**
 * Creates the TanStack `rewrite` option, which adds and removes the locale in URLs. The rules are in `routing`.
 *
 * **Example** (Current locale is `fr`)
 *
 * ```ts
 * const { input, output } = createRewrite({ router, i18n, routing });
 *
 * output?.({ url: new URL("https://shop.test/about") }); // => "https://shop.test/fr/about"
 * input?.({ url: new URL("https://shop.test/fr/about") }); // => "https://shop.test/about"
 * ```
 *
 * @internal
 * @param options - The router, i18n and routing
 * @returns The rewrite
 */
export function createRewrite(options: SetupI18nOptions): LocationRewrite {
	const { i18n, router, routing } = options;

	const localizePath = (path: string) => {
		// The open URL: "/en/about"
		const openPath = getCurrentPath(router);
		// { locale: "en", path: "/about" }
		const currentPage = routing.delocalizeUrl(openPath);

		// Is `path` the open page? "/about/" and "/about" are the same page.
		const isOpenPage = trimSlash(currentPage.path) === trimSlash(path);

		// Already in the current locale: keep "/en/about". TanStack would redirect to "/about", which could show French.
		if (isOpenPage && currentPage.locale === i18n.locale) {
			return copySlash(openPath, path);
		}

		// Any other page: "/about" => "/fr/about"
		return routing.localizeUrl(path, i18n.locale);
	};

	const localeRewrite: LocationRewrite = {
		// Browser to router: "/fr/about" => "/about"
		input: ({ url }) =>
			replacePath(url, routing.delocalizeUrl(url.pathname).path),
		// Router to browser: "/about" => "/fr/about"
		output: ({ url }) => replacePath(url, localizePath(url.pathname)),
	};

	// The `rewrite` passed to `createRouter`, if any. TanStack accepts only one, so both are combined.
	const { rewrite: appRewrite } = router.options;
	// Theirs never sees the locale. Input: ours, then theirs. Output: theirs, then ours.
	return appRewrite
		? composeRewrites([localeRewrite, appRewrite])
		: localeRewrite;
}
