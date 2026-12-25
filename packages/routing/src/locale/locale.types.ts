/**
 * What is read of a request. A `Request` has it.
 *
 * **Example** (In a place that has the headers, but no request)
 *
 * ```ts
 * const request: RoutingRequest = { url: "/about", headers: new Headers() };
 * ```
 */
export type RoutingRequest = {
	/** The full URL, or the path. */
	readonly url: string;
	readonly headers: { readonly get: (name: string) => string | null };
};
