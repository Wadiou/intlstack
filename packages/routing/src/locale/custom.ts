import type { Persist } from "./locale.types.ts";

/**
 * Saves the language in a place of the app, such as the account of a reader.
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
 * @param place - How it is read and written, on each side
 * @returns The place, for `persist`
 */
export function custom(place: Persist): Persist {
	return place;
}
