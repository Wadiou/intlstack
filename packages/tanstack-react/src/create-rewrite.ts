import { composeRewrites, type LocationRewrite } from "@tanstack/react-router";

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

	const localeRewrite: LocationRewrite = {
		// Browser to router: "/fr/about" => "/about"
		input: ({ url }) =>
			replacePath(url, routing.delocalizeUrl(url.pathname).path),
		// Router to browser: "/about" => "/fr/about". `i18n.locale` is read on each call, because it can change.
		output: ({ url }) =>
			replacePath(url, routing.localizeUrl(url.pathname, i18n.locale)),
	};

	// The `rewrite` passed to `createRouter`, if any. TanStack accepts only one, so both are combined.
	const { rewrite: appRewrite } = router.options;
	// Theirs never sees the locale. Input: ours, then theirs. Output: theirs, then ours.
	return appRewrite
		? composeRewrites([localeRewrite, appRewrite])
		: localeRewrite;
}
