import type { AnyRouter } from "@tanstack/react-router";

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
export function getBasepath(router: AnyRouter): string {
	// "/shop/" => "shop", and the default "/" => ""
	const trimmed = router.basepath.replace(/^\//u, "").replace(/\/$/u, "");
	// "shop" => "/shop"
	return trimmed === "" ? "" : `/${trimmed}`;
}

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
	const [path = "/"] = (getCurrentUrl(router) ?? "/").split(/[?#]/u);
	return path;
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
	const href = getBasepath(router) + url;

	// The state from `<Link state={{ from: "cart" }}>`. `replace` removes it unless it is passed again.
	const { state } = history.location;

	// Replaces "/shop/about" in the history, so the back button does not return to it.
	history.replace(href, state);
}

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
export function replacePath(url: URL, path: string): URL {
	const copy = new URL(url);
	copy.pathname = path;
	return copy;
}

/**
 * Adds cookies to a response, and keeps the ones it has.
 *
 * **Example** (A page that already saves the cart)
 *
 * ```ts
 * const page = new Response("page", { headers: { "set-cookie": "cart=1" } });
 *
 * addCookies(page, ["LOCALE=fr"]).headers.getSetCookie(); // => ["cart=1", "LOCALE=fr"]
 * ```
 *
 * @internal
 * @param response - The response of the page
 * @param cookies - The `Set-Cookie` headers to add
 * @returns A copy with the cookies
 */
export function addCookies(
	response: Response,
	cookies: readonly string[],
): Response {
	// A copy, because the headers of some responses cannot change, such as the ones `fetch` gives.
	const copy = new Response(response.body, response);

	for (const cookie of cookies) copy.headers.append("set-cookie", cookie);

	return copy;
}

/**
 * Removes the slash at the end of a path.
 *
 * **Example** (A page and the home page)
 *
 * ```ts
 * trimSlash("/about/"); // => "/about"
 * trimSlash("/"); // => ""
 * ```
 *
 * @internal
 * @param path - The path
 * @returns The path without it
 */
export function trimSlash(path: string): string {
	return path.replace(/\/$/u, "");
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
export function copySlash(path: string, from: string): string {
	const hasSlash = from !== "/" && from.endsWith("/");
	return trimSlash(path) + (hasSlash ? "/" : "");
}
