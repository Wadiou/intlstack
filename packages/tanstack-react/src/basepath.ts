/**
 * Gives the `basepath` of the router, ready to put before a URL.
 *
 * **Example** (With and without a `basepath`)
 *
 * ```ts
 * getBasepath("/"); // => "", the default
 * getBasepath("/shop"); // => "/shop"
 * getBasepath("shop/"); // => "/shop"
 * ```
 *
 * @internal
 * @param basepath - As the app wrote it
 * @returns The `basepath`, or `""` when there is none
 */
export function getBasepath(basepath: string): string {
	// "/shop/" => "shop", and the default "/" => ""
	const trimmed = trimSlash(basepath.replace(/^\//u, ""));
	// "shop" => "/shop"
	return trimmed && `/${trimmed}`;
}

/**
 * Removes the `basepath` from a URL.
 *
 * **Example** (`basepath` is `/shop`)
 *
 * ```ts
 * removeBasepath("/shop/fr/about?page=2", "/shop"); // => "/fr/about?page=2"
 * removeBasepath("/shop", "/shop"); // => "/"
 * removeBasepath("/shopping", "/shop"); // => undefined
 * ```
 *
 * @internal
 * @param url - The URL, without its origin
 * @param basepath - From {@link getBasepath}
 * @returns The locale, path, query and hash. Undefined for a URL outside the `basepath`
 */
export function removeBasepath(
	url: string,
	basepath: string,
): string | undefined {
	if (!url.startsWith(basepath)) return undefined;

	// "/fr/about?page=2"
	const rest = url.slice(basepath.length);
	if (rest.startsWith("/")) return rest;

	// "/shop" => "/", and "/shop?page=2" => "/?page=2". But "/shopping" only starts with the same letters.
	return /^(?:$|[?#])/u.test(rest) ? `/${rest}` : undefined;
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
