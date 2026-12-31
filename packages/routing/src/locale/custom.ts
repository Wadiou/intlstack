import type { Persist } from "./locale.types.ts";

/**
 * Declares a persistence provider, such as a reader’s account. The router calls its methods on demand.
 *
 * Both sides are asked for, so none is forgotten. Write `false` for one that does not exist.
 *
 * **Example** (An account, on the server and in the browser)
 *
 * ```ts
 * const account = custom({
 * 	server: {
 * 		read: ({ request }) => getUserLocale(request),
 * 		write: (locale, { request }) => setUserLocale(request, locale),
 * 	},
 * 	client: {
 * 		read: () => currentUser.locale,
 * 		write: (locale) => api.updateLocale(locale),
 * 	},
 * });
 * ```
 *
 * @param provider - Browser and server implementations
 * @returns The same provider for use in `persist`
 */
export function custom(provider: Persist): Persist {
	return provider;
}
