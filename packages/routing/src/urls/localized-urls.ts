import { createPathnames, type Pathnames } from "./pathnames.ts";
import { coversPath, type Paths } from "./paths.ts";
import { createPrefixes } from "./prefixes.ts";
import { splitPath } from "./split-path.ts";

/** Parse absolute strings once so domain and path matching see the same URL as the browser.
 * @param input - Page URL or application path
 * @returns URL parts for absolute URLs and the original text for relative paths
 */
function parseUrl(input: string | UrlParts): string | UrlParts {
	if (typeof input !== "string" || input.startsWith("/")) return input;
	try {
		return new URL(input);
	} catch {
		// A relative path carries no host.
		return input;
	}
}

/** What decides how the URLs of an app look. */
type UrlSettings<Locale extends string> = {
	readonly locales: readonly Locale[];
	/** Whether a locale has a prefix. */
	readonly hasPrefix: (locale: Locale) => boolean;
	/** Prefixes that are not the name of the locale. */
	readonly prefixes?: Readonly<Partial<Record<Locale, string>>> | undefined;
	readonly domain?:
		| ((host: string) => { locale: Locale; base: string } | undefined)
		| undefined;
	readonly inferPathLocale?: boolean;
	readonly pathnames?: Pathnames<Locale> | undefined;
	readonly ignore: Paths;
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
 *
 * @internal
 */
export type UrlParts = {
	readonly host?: string;
	readonly pathname: string;
	readonly search: string;
	readonly hash: string;
};

/**
 * What `delocalize` gives: a URL in parts, with its language taken out.
 *
 * **Example** (`/fr/about?page=2`)
 *
 * ```ts
 * const parts: DelocalizedParts<"en" | "fr"> = {
 * 	pathname: "/fr/about",
 * 	locale: "fr",
 * 	path: "/about",
 * 	rest: "?page=2",
 * 	canHaveLocale: true,
 * };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type DelocalizedParts<Locale extends string> = {
	/** The whole path, made safe. */
	readonly pathname: string;
	/** The language in it, if any. */
	readonly locale: Locale | undefined;
	/** The path without the language. */
	readonly path: string;
	/** The query and the hash. */
	readonly rest: string;
	/** Whether the page can have a language: it is not ignored. */
	readonly canHaveLocale: boolean;
	readonly domainBase?: string | undefined;
};

/**
 * Puts a language in the URLs of an app, and takes it out.
 *
 * **Example** (The same page in another language)
 *
 * ```ts
 * function inFrench(urls: LocalizedUrls<"en" | "fr">, url: string): string {
 * 	return urls.localize(urls.delocalize(url).path, "fr");
 * }
 * ```
 *
 * @template Locale - Locales of the app
 */
export type LocalizedUrls<Locale extends string> = {
	/** Takes the language out of a URL: a text, with or without its host, or `window.location`. */
	readonly delocalize: (
		url: string | UrlParts,
		basePath?: string,
	) => DelocalizedParts<Locale>;
	/** Puts a language in the URL of a page. A language the page already has is replaced. */
	readonly localize: (
		path: string,
		locale: Locale,
		includePrefix?: boolean,
	) => string;
};

/**
 * Creates the functions that put a language in the URLs, and take it out, of an app.
 *
 * **Example** (English without a prefix)
 *
 * ```ts
 * const urls = createLocalizedUrls({
 * 	locales: ["en", "fr"],
 * 	hasPrefix: (locale) => locale !== "en",
 * 	ignore: [],
 * });
 *
 * urls.localize("/about", "fr"); // => "/fr/about"
 * urls.delocalize("/fr/about").path; // => "/about"
 * ```
 *
 * @internal
 * @param settings - What decides how they look
 * @returns The functions
 * @throws `INVALID_PREFIX` or `DUPLICATE_PREFIX`
 */
export function createLocalizedUrls<Locale extends string>(
	settings: UrlSettings<Locale>,
): LocalizedUrls<Locale> {
	const prefixes = createPrefixes(settings.locales, settings.prefixes);
	const names =
		settings.pathnames &&
		createPathnames(settings.pathnames, settings.locales, prefixes);
	const isIgnored = (path: string) => coversPath(settings.ignore, path);

	// Reads "/fr/about" as { locale: "fr", path: "/about", canHaveLocale: true }.
	const readPath = (whole: string) => {
		// The first part of the path: "fr" in "/fr/about", and "about" in "/about".
		const [, first = ""] = whole.split("/", 2);
		// "fr" is a prefix of the app, so it is French. "about" is not, so there is no language.
		const locale = isIgnored(whole) ? undefined : prefixes.localeOf(first);
		// Without the "/fr" in front: "/fr/about" becomes "/about", and "/fr" becomes "/".
		const path =
			locale === undefined ? whole : whole.slice(first.length + 1) || "/";
		const canonical = names && !isIgnored(path) ? names.canonical(path) : path;
		return { locale, path: canonical, canHaveLocale: !isIgnored(canonical) };
	};

	return {
		delocalize: (input, basePath) => {
			const url = parseUrl(input);
			const whole =
				typeof url === "string" ? url : url.pathname + url.search + url.hash;
			const { pathname: full, rest } = splitPath(whole);
			const domain =
				typeof url === "string" || !url.host
					? undefined
					: settings.domain?.(url.host);
			// Frameworks can already have removed the deployment path.
			let domainBase = domain?.base || basePath;
			if (
				domainBase &&
				full !== domainBase &&
				!full.startsWith(`${domainBase}/`)
			)
				domainBase = "";
			const pathname = domainBase ? full.slice(domainBase.length) || "/" : full;
			const parts = readPath(pathname);
			let locale = domain?.locale ?? parts.locale;
			// A translated path can identify a language by itself. Shared paths still use preferences.
			if (settings.inferPathLocale && names && !locale && parts.canHaveLocale) {
				const matches = settings.locales.filter(
					(candidate) => names.localize(parts.path, candidate) === pathname,
				);
				if (matches.length === 1) [locale] = matches;
			}

			return {
				pathname,
				rest,
				...parts,
				locale,
				domainBase,
			};
		},
		localize: (
			localized,
			locale,
			includePrefix = settings.hasPrefix(locale),
		) => {
			const { pathname, rest } = splitPath(localized);
			// A language that is already there is taken out first: "/en/about" becomes "/about".
			const { path, canHaveLocale } = readPath(pathname);
			// No prefix to add: the path is ignored, or the language has none, such as the default one.
			if (!canHaveLocale) return path + rest;
			const visible = names?.localize(path, locale) ?? path;
			if (!includePrefix) return visible + rest;
			// "/about" becomes "/fr/about". The home page "/" becomes "/fr", and not "/fr/".
			return `/${prefixes.of(locale)}${visible === "/" ? "" : visible}${rest}`;
		},
	};
}
