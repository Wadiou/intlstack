import { composeRewrites, type LocationRewrite } from "@tanstack/react-router";

import type { SetupI18nOptions } from "./setup-i18n.ts";
import { copySlash, getCurrentPath, replacePath, trimSlash } from "./utils.ts";

/**
 * Adds the current locale to a path, as the browser shows it.
 *
 * **Details**
 *
 * The open page keeps its URL when it already has the current locale. English has no prefix here, but a reader can open
 * `/en/about`. When their locale cannot be saved, routing leaves them there, because `/about` could show French.
 *
 * **Example** (Current locale is `en`, which has no prefix)
 *
 * ```ts
 * // "/contact" is open
 * localizePath("/about", options); // => "/about"
 * // "/en/about" is open
 * localizePath("/about", options); // => "/en/about"
 * ```
 *
 * @internal
 * @param path - The path without a locale
 * @param options - The router, i18n and routing
 * @returns The path with the locale
 */
function localizePath(path: string, options: SetupI18nOptions): string {
	const { i18n, router, routing } = options;

	// The open URL: "/en/about"
	const openPath = getCurrentPath(router);
	// { locale: "en", path: "/about" }
	const open = routing.delocalizeUrl(openPath);

	// Is `path` the open page? "/about/" and "/about" are the same page.
	const isOpenPage = trimSlash(open.path) === trimSlash(path);

	// Already in the current locale: keep "/en/about". TanStack would redirect to "/about", which could show French.
	if (isOpenPage && open.locale === i18n.locale) {
		return copySlash(openPath, path);
	}

	// Any other page: "/about" => "/fr/about"
	return routing.localizeUrl(path, i18n.locale);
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
	const { router, routing } = options;

	const localeRewrite: LocationRewrite = {
		// Browser to router: "/fr/about" => "/about"
		input: ({ url }) =>
			replacePath(url, routing.delocalizeUrl(url.pathname).path),
		// Router to browser: "/about" => "/fr/about"
		output: ({ url }) => replacePath(url, localizePath(url.pathname, options)),
	};

	// The `rewrite` passed to `createRouter`, if any. TanStack accepts only one, so both are combined.
	const { rewrite: appRewrite } = router.options;
	// Theirs never sees the locale. Input: ours, then theirs. Output: theirs, then ours.
	return appRewrite
		? composeRewrites([localeRewrite, appRewrite])
		: localeRewrite;
}
