import type { Awaitable, FoundLocale } from "../locale/locale.types.ts";
import type {
	LocalizedUrls,
	DelocalizedParts,
} from "../urls/localized-urls.ts";

/**
 * The language of a URL, its page, and where to send the reader.
 *
 * **Example** (Someone who chose French opens `/about?page=2`)
 *
 * ```ts
 * const resolved: ResolvedUrl = {
 * 	locale: "fr",
 * 	from: "persist",
 * 	suggested: undefined,
 * 	path: "/about?page=2",
 * 	redirect: "/fr/about?page=2",
 * };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type ResolvedUrl<Locale extends string = string> =
	FoundLocale<Locale> & {
		/** The page without its language, with its query. */
		readonly path: string;
		/** Whether `ignore` covers the path, so it has no page for each language: `true` for "/api/users". */
		readonly isIgnored: boolean;
		/**
		 * Where to send the reader, or undefined to show the page.
		 *
		 * On a server, send it with the status 307, and tell caches not to store it: it is only right for this reader.
		 */
		readonly redirect: string | undefined;
	};

/**
 * What {@link resolveUrl} needs. The server and the browser only differ here.
 *
 * **Example** (Someone with French saved, in a browser)
 *
 * ```ts
 * const persistence = createClientPersistence(config);
 * const sources = createClientSources(providers, persistence.readAfterWrite);
 * const tools: ResolveTools<"en" | "fr"> = {
 * 	urls,
 * 	findLocale: (urlLocale) => findLocale(settings, sources, urlLocale),
 * 	saveLocale: (locale) => persistence.saveLocale(providers.persist, locale),
 * };
 * ```
 *
 * @internal
 * @template Locale - Locales of the app
 */
export type ResolveTools<Locale extends string> = {
	/** Puts a language in a URL, and takes it out. */
	readonly urls: LocalizedUrls<Locale>;
	/** Finds the language of the reader. Takes the one of the URL, or undefined to know what they get without it. */
	readonly findLocale: (
		urlLocale: Locale | undefined,
	) => Promise<FoundLocale<Locale>>;
	/** Saves a language, and tells whether every provider succeeded. */
	readonly saveLocale: (locale: Locale) => Awaitable<boolean>;
};

/**
 * Compares two paths. The last slash does not count, because the framework decides it. If it did, a reader could be
 * sent from `/fr` to `/fr/` and back, without end.
 *
 * @param one - A path
 * @param other - Another path
 * @returns Whether they are the same page
 */
function isSamePath(one: string, other: string): boolean {
	return one.replace(/\/$/u, "") === other.replace(/\/$/u, "");
}

/**
 * Decides the language of a page that someone opens, saves it when it is a new choice, and gives the right URL.
 *
 * This is the one rule of the package for that. The server and the browser both use it.
 *
 * **Example** (Someone with French saved opens a page in English)
 *
 * ```ts
 * const { locale, redirect } = await resolveUrl(tools.urls.delocalize("/en/about"), tools);
 *
 * locale; // => "en", which is now saved
 * redirect; // => "/about"
 * ```
 *
 * @internal
 * @param url - The URL parsed before reading preferences
 * @param tools - How to find and save a language, on this side
 * @returns The language, the page, and the redirect
 */
export async function resolveUrl<Locale extends string>(
	url: DelocalizedParts<Locale>,
	tools: ResolveTools<Locale>,
): Promise<ResolvedUrl<Locale>> {
	const { findLocale, saveLocale, urls } = tools;

	const path = url.path + url.rest;
	const isIgnored = !url.canHaveLocale;
	const redirectFor = (locale: Locale) => {
		const target = urls.localize(url.path, locale);
		return isSamePath(target, url.pathname)
			? undefined
			: (url.domainBase ?? "") + target + url.rest;
	};

	const found = await findLocale(url.locale);
	const { locale } = found;

	// Only a locale in the URL represents a new choice to persist.
	if (found.from !== "url") {
		return { ...found, path, isIgnored, redirect: redirectFor(locale) };
	}

	const withoutUrl = await findLocale(undefined);
	const sameLocale = withoutUrl.locale === locale;
	const saved = !sameLocale && (await saveLocale(locale));

	const redirect = redirectFor(locale);
	const losesLocale =
		url.domainBase === undefined &&
		redirect !== undefined &&
		urls.delocalize(redirect).locale === undefined;

	// A first cookie write can appear to succeed even if the browser refuses it.
	// Drop the locale only if the next request can recover it without the prefix.
	const canOmitLocale = sameLocale || (saved && withoutUrl.from === "persist");
	return {
		...found,
		suggested: sameLocale ? withoutUrl.suggested : undefined,
		path,
		isIgnored,
		redirect: losesLocale && !canOmitLocale ? undefined : redirect,
	};
}
