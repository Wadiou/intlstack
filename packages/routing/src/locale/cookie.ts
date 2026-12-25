import type { PersistClient, PersistServer } from "./locale.types.ts";

/** The page, in a browser. Reading `cookie` gives all cookies, and setting it writes one. */
declare const document: { cookie: string };

const year = 365 * 24 * 60 * 60;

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
 * Saves the language a reader chose in a cookie, for a year.
 *
 * **Example** (A cookie with another name)
 *
 * ```ts
 * const headers = new Headers({ cookie: "theme=dark; lang=fr" });
 * const request = { url: "/", method: "GET", headers };
 *
 * cookie({ name: "lang" }).server.read({ request }); // => "fr"
 * cookie().server.read({ request }); // => undefined
 * ```
 *
 * @param settings - What the app wants to change
 * @returns The place, for `persist`
 */
export function cookie(settings: CookieSettings = {}): {
	readonly server: PersistServer;
	readonly client: PersistClient;
} {
	const start = `${settings.name ?? "LOCALE"}=`;
	// Finds the language in all cookies: "theme=dark; LOCALE=fr" gives "fr".
	const read = (cookies: string) => {
		const value = cookies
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
	};

	// Writes one cookie: "LOCALE=fr; Path=/; Max-Age=31536000; SameSite=Lax".
	const write = (locale: string) =>
		`${start}${encodeURIComponent(locale)}; Path=/; Max-Age=${year}; SameSite=Lax`;

	return {
		// On the server, the cookies are in the request. In the browser, they are in the page.
		server: {
			read: ({ request }) => read(request.headers.get("cookie") ?? ""),
			write: (locale, { setCookie }) => setCookie(write(locale)),
		},
		client: {
			read: () => read(document.cookie),
			write: (locale) => {
				document.cookie = write(locale);
			},
		},
	};
}
