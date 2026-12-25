/**
 * A path, and the query and hash after it.
 *
 * **Example** (The parts of `/about?page=2#top`)
 *
 * ```ts
 * const parts: SplitPath = { pathname: "/about", rest: "?page=2#top" };
 * ```
 */
export type SplitPath = {
	/** The path, which starts with one slash. */
	readonly pathname: string;
	/** The query and the hash, as they were. */
	readonly rest: string;
};

/**
 * Splits a path from its query, and makes it safe to send a reader to.
 *
 * **Details**
 *
 * A browser reads `//evil.com` and `/\evil.com` as another site. Slashes are joined and backslashes encoded, so the
 * path always stays on this one. Nothing else is decoded or changed.
 *
 * **Example** (A link that tries to leave)
 *
 * ```ts
 * splitPath("//evil.com?a=1"); // => { pathname: "/evil.com", rest: "?a=1" }
 * ```
 *
 * @internal
 * @param path - A path, with or without a query
 * @returns Both parts
 */
export function splitPath(path: string): SplitPath {
	const end = path.search(/[?#]/u);
	const pathname = end === -1 ? path : path.slice(0, end);
	return {
		pathname: `/${pathname}`
			// A browser drops these, which would join the slashes around them.
			.split(/[\t\n\r]/u)
			.join("")
			.split("\\")
			.join("%5C")
			.split(/\/+/u)
			.join("/"),
		rest: end === -1 ? "" : path.slice(end),
	};
}
