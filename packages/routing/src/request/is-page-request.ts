import type { IncomingRequest } from "../locale/locale.types.ts";

/**
 * Tells whether a reader opens a page. A form, an image or a fetch is something else.
 *
 * **Example** (A page, and a fetch)
 *
 * ```ts
 * const page = new Headers({ "sec-fetch-dest": "document" });
 * const fetched = new Headers({ "sec-fetch-dest": "empty" });
 *
 * isPageRequest({ url: "/", method: "GET", headers: page }); // => true
 * isPageRequest({ url: "/", method: "GET", headers: fetched }); // => false
 * isPageRequest({ url: "/", method: "POST", headers: page }); // => false
 * ```
 *
 * @internal
 * @param request - The request
 * @returns Whether a page is opened
 */
export function isPageRequest(request: IncomingRequest): boolean {
	const { headers, method } = request;
	// A form is sent with "POST". It would lose its data in a redirect.
	if (method !== "GET" && method !== "HEAD") return false;

	// Browsers say what they load: "document" for a page, "image" for an image, and "empty" for a fetch.
	const target = headers.get("sec-fetch-dest");
	if (target !== null) return target === "document";

	// Older browsers do not. They ask for "text/html" when they open a page.
	const accept = headers.get("accept") ?? "text/html";
	return accept.includes("text/html");
}
