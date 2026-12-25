/**
 * Paths that never have a language.
 *
 * A path such as `/api` also covers everything under it, but not `/apis`. The function gets a path without its query.
 *
 * **Example** (Two paths, and every file)
 *
 * ```ts
 * const paths: Ignore = ["/api", "/admin"];
 * const files: Ignore = (path) => path.endsWith(".pdf");
 * ```
 */
export type Ignore = readonly `/${string}`[] | ((path: string) => boolean);

/**
 * Creates the function that tells whether a path is ignored.
 *
 * **Example** (An API)
 *
 * ```ts
 * const isIgnored = createIgnore(["/api"]);
 *
 * isIgnored("/api/users"); // => true
 * isIgnored("/apis"); // => false
 * ```
 *
 * @internal
 * @param ignore - Paths of the app
 * @returns The function
 */
export function createIgnore(ignore: Ignore): (path: string) => boolean {
	if (typeof ignore === "function") return ignore;
	return (path) =>
		ignore.some((start) => path === start || path.startsWith(`${start}/`));
}
