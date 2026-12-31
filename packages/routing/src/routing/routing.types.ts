import type { Config } from "intlstack";

import type {
	FirstVisit,
	FoundLocale,
	RoutingRequest,
	Infer,
	Persist,
} from "../locale/locale.types.ts";
import type { ResolvedRequest } from "../request/resolve-request.ts";
import type { ResolvedUrl } from "../request/resolve-url.ts";
import type { UrlParts } from "../urls/localized-urls.ts";
import type { Pathnames } from "../urls/pathnames.ts";
import type { Paths } from "../urls/paths.ts";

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
 * Other settings for some paths. What is left out is the same as in the rest of the app.
 *
 * The paths have no language: `/admin` also covers `/ar/admin`.
 *
 * **Example** (Never guessing the language of the admin pages)
 *
 * ```ts
 * const override: Override = { paths: ["/admin"], infer: [] };
 * ```
 */
export type Override = {
	/** The paths it is for: a list, or a function that tells. */
	readonly paths: Paths;
	/** Where the language is saved, on these paths. */
	readonly persist?: readonly Persist[];
	/** How it is guessed, on these paths. `[]` never guesses. */
	readonly infer?: readonly Infer[];
	/** What a guess does, on these paths. */
	readonly firstVisit?: FirstVisit;
};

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
 * 	persist: [cookie({ name: "lang" })],
 * 	infer: [acceptLanguage()],
 * 	firstVisit: "suggest",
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
	/** Localized public paths, keyed by canonical app path. */
	readonly pathnames?: Pathnames<Locale>;
	/** One dedicated host per locale, optionally with protocol, port and deployment base path. */
	readonly domains?: Readonly<Record<Locale, string>>;
	/** Paths that never have a language, such as `["/api"]`, or a function that tells. None by default. */
	readonly ignore?: Paths;
	/** Where the language a reader chose is saved. The first with an answer wins. `[cookie()]` by default. */
	readonly persist?: readonly Persist[];
	/** How the language is guessed when none was chosen. `[acceptLanguage()]` by default. */
	readonly infer?: readonly Infer[];
	/** What a guess does: send the reader to their language, or only suggest it. `redirect` by default. */
	readonly firstVisit?: FirstVisit;
	/** Other settings for some paths. The first one that covers a path is used. None by default. */
	readonly overrides?: readonly Override[];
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
 * Puts a language in the URLs of an app, takes it out, and finds the one of a request. `defineRouting` makes it.
 *
 * **Example** (A link to the same page in another language)
 *
 * ```ts
 * function switchTo(routing: Routing<"en" | "fr">, url: URL): string {
 * 	return routing.localizeUrl(routing.delocalizeUrl(url).path, "fr");
 * }
 * ```
 *
 * @template Locale - Locales of the app
 */
export type Routing<Locale extends string = string> = {
	/**
	 * Takes the language out of a URL, and says which one it was.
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
	/** Absolute links for the current page, including x-default. Pass a public HTTP(S) URL.
	 * Ignored pages and pages with indistinguishable language URLs have no alternates.
	 */
	readonly alternateLinks: (
		url: string | URL,
		options?: {
			/** Shared deployment path. An explicit path on a locale domain takes precedence. */
			readonly basePath?: string;
			/** Static sites can use the default locale's actual page instead of a detection URL. */
			readonly xDefault?: "unprefixed" | "defaultLocale";
		},
	) => readonly {
		readonly rel: "alternate";
		readonly hrefLang: Locale | "x-default";
		readonly href: string;
	}[];
	/** What only a server can do: it has the request. */
	readonly server: {
		/**
		 * Finds the language of a request, on a server: the one in the URL, then the one the reader chose, then a guess, and then the
		 * default one.
		 *
		 * **Example** (A reader who chose French before)
		 *
		 * ```ts
		 * const headers = new Headers({ cookie: "LOCALE=fr" });
		 *
		 * await routing.server.findLocale({ url: "/about", method: "GET", headers }); // => { locale: "fr", from: "persist" }
		 * await routing.server.findLocale({ url: "/en/about", method: "GET", headers }); // => { locale: "en", from: "url" }
		 * ```
		 */
		readonly findLocale: (
			request: RoutingRequest,
		) => Promise<FoundLocale<Locale>>;
		/**
		 * Finds the language of a request, where to send the reader, and what to save. For servers.
		 *
		 * **Example** (A reader who chose French opens a page without a language)
		 *
		 * ```ts
		 * const request = new Request("https://shop.test/about", {
		 * 	headers: { cookie: "LOCALE=fr" },
		 * });
		 *
		 * await routing.server.resolveRequest(request);
		 * // => { locale: "fr", from: "persist", path: "/about", redirect: "/fr/about", cookies: [] }
		 * ```
		 */
		readonly resolveRequest: (
			request: RoutingRequest,
		) => Promise<ResolvedRequest<Locale>>;
	};
	/** What only a browser can do: it has the page. */
	readonly client: {
		/**
		 * Reads the current language without saving a preference or waiting for pending browser writes.
		 *
		 * **Example** (When the app starts)
		 *
		 * ```ts
		 * const { locale } = await routing.client.findLocale(window.location);
		 * ```
		 */
		readonly findLocale: (
			url: string | UrlParts,
		) => Promise<FoundLocale<Locale>>;
		/**
		 * Finds the language of the page that someone opens, and its right URL. Saves the language of the URL when it is a new choice.
		 * The rule is the one of `resolveRequest`. For an app without a server.
		 *
		 * A newer navigation prevents an older lookup from starting a write. Each call still returns its own result.
		 *
		 * **Example** (A reader who chose French opens a page in English)
		 *
		 * ```ts
		 * await routing.client.resolveUrl("/en/about");
		 * // => { locale: "en", from: "url", suggested: undefined, path: "/about", isIgnored: false, redirect: "/about" }
		 * ```
		 */
		readonly resolveUrl: (
			url: string | UrlParts,
		) => Promise<ResolvedUrl<Locale>>;
		/**
		 * Saves the language a reader picks, in a browser, and gives the URL of the page in it.
		 * Independent providers save concurrently. Reuse the same client object across paths to order writes to a shared destination.
		 *
		 * Each call returns its own destination after the save attempt. The adapter decides whether to navigate.
		 * A failed provider reports to `onError`. If that hook throws, the promise rejects.
		 *
		 * **Example** (A button that switches to French, on `/about`)
		 *
		 * ```ts
		 * await routing.client.changeLocale(window.location, "fr"); // => "/fr/about"
		 * ```
		 */
		readonly changeLocale: (
			url: string | UrlParts,
			locale: Locale,
		) => Promise<string>;
	};
};
