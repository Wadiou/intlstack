import type { Config } from "intlstack";

import type { Ignore } from "../urls/ignore.ts";

/**
 * Which languages have a prefix in the URL.
 *
 * - `as-needed`: all but the default one: `/about` and `/fr/about`
 * - `always`: every one: `/en/about` and `/fr/about`
 * - `never`: none: `/about` in every language
 *
 * **Example** (English with a prefix too)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 *
 * defineRouting({ config }).localizeUrl("/about", "en"); // => "/about"
 * defineRouting({ config, prefix: "always" }).localizeUrl("/about", "en"); // => "/en/about"
 * defineRouting({ config, prefix: "never" }).localizeUrl("/about", "fr"); // => "/about"
 * ```
 */
export type PrefixMode = "as-needed" | "always" | "never";

/**
 * Settings given to `defineRouting`. Only the config is required.
 *
 * **Example** (Everything an app can change)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "ar"], defaultLocale: "en" });
 * const settings: RoutingSettings<"en" | "ar"> = {
 * 	config,
 * 	prefix: "as-needed",
 * 	prefixes: { ar: "arabic" },
 * 	ignore: ["/api"],
 * };
 * ```
 *
 * @template Locale - Locales of the config
 */
export type RoutingSettings<Locale extends string = string> = {
	/** The config of the app. */
	readonly config: Config<Locale>;
	/** Which languages have a prefix. `as-needed` by default: `/about` in English, and `/fr/about`. */
	readonly prefix?: PrefixMode;
	/** Prefixes that are not the name of the locale, such as `{ ar: "arabic" }` for `/arabic/about`. */
	readonly prefixes?: Readonly<Partial<Record<Locale, string>>>;
	/** Paths that never have a language, such as `["/api"]`, or a function that tells. None by default. */
	readonly ignore?: Ignore;
};

/**
 * The parts of a URL that are read. A `URL` and `window.location` have them.
 *
 * **Example** (The page a reader is on)
 *
 * ```ts
 * const url: UrlParts = new URL("https://shop.test/fr/about?page=2#top");
 *
 * url.pathname; // => "/fr/about"
 * url.search; // => "?page=2"
 * url.hash; // => "#top"
 * ```
 */
export type UrlParts = {
	readonly pathname: string;
	readonly search: string;
	readonly hash: string;
};

/**
 * A URL with its language taken out.
 *
 * **Example** (A URL with a language, and one without)
 *
 * ```ts
 * const french: DelocalizedUrl = { locale: "fr", path: "/about?page=2" };
 * const unknown: DelocalizedUrl = { locale: undefined, path: "/about" };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type DelocalizedUrl<Locale extends string = string> = {
	/** The language in the URL, or undefined when there is none. */
	readonly locale: Locale | undefined;
	/** The page without its language. It keeps the query and the hash, and never leads to another site. */
	readonly path: string;
};

/**
 * Puts a language in the URLs of an app, and takes it out. `defineRouting` makes it.
 *
 * **Example** (A link to the same page in another language)
 *
 * ```ts
 * function switchTo(routing: Routing<"en" | "fr">, url: UrlParts): string {
 * 	return routing.localizeUrl(routing.delocalizeUrl(url).path, "fr");
 * }
 * ```
 *
 * @template Locale - Locales of the app
 */
export type Routing<Locale extends string = string> = {
	/**
	 * Takes the language out of a URL, and says which one it was. A string is a path.
	 *
	 * **Example** (With a language, and without)
	 *
	 * ```ts
	 * routing.delocalizeUrl("/fr/about?page=2"); // => { locale: "fr", path: "/about?page=2" }
	 * routing.delocalizeUrl("/about"); // => { locale: undefined, path: "/about" }
	 * ```
	 */
	readonly delocalizeUrl: (url: string | UrlParts) => DelocalizedUrl<Locale>;
	/**
	 * Puts a language in the URL of a page. A language it already has is replaced.
	 *
	 * What is not a path of the app, such as `https://…` or `#top`, is given back as it is.
	 *
	 * **Example** (A page, the same page in English, and another site)
	 *
	 * ```ts
	 * routing.localizeUrl("/about", "fr"); // => "/fr/about"
	 * routing.localizeUrl("/fr/about", "en"); // => "/about"
	 * routing.localizeUrl("https://other.com", "fr"); // => "https://other.com"
	 * ```
	 */
	readonly localizeUrl: (path: string, locale: Locale) => string;
};
