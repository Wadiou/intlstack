import type { AnyRouter } from "@tanstack/react-router";

import { getBasepath, removeBasepath } from "./basepath.ts";

/**
 * Reads the current URL, without the `basepath`.
 *
 * **Example** (`basepath` is `/shop`)
 *
 * ```ts
 * getCurrentUrl(router); // "/shop/fr/about?page=2" => "/fr/about?page=2"
 * getCurrentUrl(router); // "/shop" => "/"
 * getCurrentUrl(router); // "/shopping" => undefined
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @returns The locale, path, query and hash. Undefined for a URL outside the `basepath`
 */
export function getCurrentUrl(router: AnyRouter): string | undefined {
	// "/shop/fr/about?page=2" => "/fr/about?page=2"
	return removeBasepath(
		router.history.location.href,
		getBasepath(router.basepath),
	);
}

/**
 * Reads the path of the URL that is open, without the query and hash.
 *
 * **Example** (The browser shows `/en/about?page=2`)
 *
 * ```ts
 * getCurrentPath(router); // => "/en/about"
 * ```
 *
 * @internal
 * @param router - The router
 * @returns The path, or `/` when the URL is outside the basepath
 */
export function getCurrentPath(router: AnyRouter): string {
	return (
		removeBasepath(
			router.history.location.pathname,
			getBasepath(router.basepath),
		) ?? "/"
	);
}

/**
 * Changes the current URL, without a reload or a new history entry. Adds the `basepath`.
 *
 * **Example** (`basepath` is `/shop`)
 *
 * ```ts
 * replaceCurrentUrl(router, "/fr/about"); // the browser shows "/shop/fr/about"
 * ```
 *
 * @internal
 * @param router - The TanStack router
 * @param url - The URL, without the `basepath`
 */
export function replaceCurrentUrl(router: AnyRouter, url: string): void {
	const { history } = router;

	// "/shop" + "/fr/about" => "/shop/fr/about"
	const href = getBasepath(router.basepath) + url;

	// The state from `<Link state={{ from: "cart" }}>`. `replace` removes it unless it is passed again.
	const { state } = history.location;

	// Replaces "/shop/about" in the history, so the back button does not return to it.
	history.replace(href, state);
}

/**
 * Makes TanStack write the URL of each link again, after the locale changed.
 *
 * **Example** (The locale changed from `en` to `fr`)
 *
 * ```ts
 * refreshLinks(router); // <Link to="/about"> goes to "/fr/about", and no longer to "/about"
 * ```
 *
 * @internal
 * @param router - The TanStack router
 */
export function refreshLinks(router: AnyRouter): void {
	const { options } = router;

	// TanStack caches these URLs. A new `rewrite` object clears that cache.
	router.update({ ...options, rewrite: { ...options.rewrite } });
}
