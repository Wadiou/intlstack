/**
 * Some paths of an app: a list, or a function that tells. Used by `ignore` and `overrides`.
 *
 * A path such as `/api` also covers everything under it, but not `/apis`. `/` is only the home page. The function gets
 * a path without its query.
 *
 * **Example** (Two paths, and every file)
 *
 * ```ts
 * const pages: Paths = ["/api", "/admin"];
 * const files: Paths = (path) => path.endsWith(".pdf");
 * ```
 */
export type Paths = readonly `/${string}`[] | ((path: string) => boolean);

/**
 * Tells whether a path is one of some paths.
 *
 * **Example** (An API)
 *
 * ```ts
 * coversPath(["/api"], "/api/users"); // => true
 * coversPath(["/api"], "/apis"); // => false
 * ```
 *
 * @internal
 * @param paths - Some paths of the app
 * @param path - The path to look for
 * @returns Whether it is one of them, or under one
 */
export function coversPath(paths: Paths, path: string): boolean {
	if (typeof paths === "function") return paths(path);
	// "/api" covers "/api" and "/api/users". The slash keeps "/apis" out.
	return paths.some((start) => path === start || path.startsWith(`${start}/`));
}
