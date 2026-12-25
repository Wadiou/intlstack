import type { RoutingRequest } from "./locale.types.ts";

/**
 * Settings of the cookie.
 *
 * **Example** (A cookie that is already there)
 *
 * ```ts
 * const settings: CookieSettings = { name: "lang" };
 * ```
 */
export type CookieSettings = {
	/** Its name. `LOCALE` by default. */
	readonly name?: string;
};

/**
 * Reads the language a reader chose from a cookie.
 *
 * **Example** (A cookie with another name)
 *
 * ```ts
 * const headers = new Headers({ cookie: "theme=dark; lang=fr" });
 *
 * cookie({ name: "lang" }).read({ url: "/", headers }); // => "fr"
 * cookie().read({ url: "/", headers }); // => undefined
 * ```
 *
 * @param settings - What the app wants to change
 * @returns The function that reads it. It gives undefined when there is no cookie
 */
export function cookie(settings: CookieSettings = {}): {
	readonly read: (request: RoutingRequest) => string | undefined;
} {
	const start = `${settings.name ?? "LOCALE"}=`;
	return {
		read: ({ headers }) => {
			const value = (headers.get("cookie") ?? "")
				// "theme=dark; LOCALE=fr" becomes "theme=dark" and "LOCALE=fr".
				.split(";")
				.map((part) => part.trim())
				// Keeps "LOCALE=fr", and takes "fr" from it.
				.find((part) => part.startsWith(start))
				?.slice(start.length);
			try {
				// Some sites save it encoded: "pt%2DBR" becomes "pt-BR".
				return value === undefined ? undefined : decodeURIComponent(value);
			} catch {
				// Badly encoded. It is given as it is, and skipped later, because no app has such a language.
				return value;
			}
		},
	};
}
