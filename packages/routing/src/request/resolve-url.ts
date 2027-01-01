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
 * Compare the page language with what the reader would get without it.
 * @param page - Page captured before any asynchronous lookup
 * @param urls - Rules for canonical redirects
 * @param preference - Saved, inferred or default language without the URL
 * @param saveLocale - Persist a new URL choice if the navigation is still current
 * @returns The active language and any safe redirect
 */
export async function resolveUrl<Locale extends string>(
	page: DelocalizedParts<Locale>,
	urls: LocalizedUrls<Locale>,
	preference: FoundLocale<Locale>,
	saveLocale: (locale: Locale) => Awaitable<boolean>,
): Promise<ResolvedUrl<Locale>> {
	const locale = page.locale ?? preference.locale;
	const path = page.path + page.rest;
	const isIgnored = !page.canHaveLocale;
	const target = urls.localize(page.path, locale);
	const redirect = isSamePath(target, page.pathname)
		? undefined
		: (page.domainBase ?? "") + target + page.rest;
	if (page.locale === undefined)
		return { ...preference, path, isIgnored, redirect };

	const sameLocale = preference.locale === locale;
	const saved = !sameLocale && (await saveLocale(locale));
	const losesLocale =
		page.domainBase === undefined &&
		redirect !== undefined &&
		urls.delocalize(redirect).locale === undefined;

	// A first cookie write can appear to succeed even if the browser refuses it.
	// Drop the locale only if the next request can recover it without the prefix.
	const canOmitLocale = sameLocale || (saved && preference.from === "persist");
	return {
		locale,
		from: "url",
		suggested: sameLocale ? preference.suggested : undefined,
		path,
		isIgnored,
		redirect: losesLocale && !canOmitLocale ? undefined : redirect,
	};
}
