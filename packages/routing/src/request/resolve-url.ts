import type { FoundLocale } from "../locale/locale.types.ts";
import type { LocalizedUrls, UrlParts } from "../urls/localized-urls.ts";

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
 * const tools: ResolveTools<"en" | "fr"> = {
 * 	urls,
 * 	detectLocale: async () => ({ locale: "fr", from: "persist", suggested: undefined }),
 * 	saveLocale: (locale) => saveClientLocale(config, [cookie()], locale),
 * };
 * ```
 *
 * @internal
 * @template Locale - Locales of the app
 */
export type ResolveTools<Locale extends string> = {
	/** Puts a language in a URL, and takes it out. */
	readonly urls: LocalizedUrls<Locale>;
	/** Finds the language that the reader has without the URL. */
	readonly detectLocale: () => Promise<FoundLocale<Locale>>;
	/** Saves a language, and tells whether every place did. */
	readonly saveLocale: (locale: Locale) => Promise<boolean>;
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
 * const { locale, redirect } = await resolveUrl("/en/about", tools);
 *
 * locale; // => "en", which is now saved
 * redirect; // => "/about"
 * ```
 *
 * @internal
 * @param opened - The URL
 * @param tools - How to find and save a language, on this side
 * @returns The language, the page, and the redirect
 */
export async function resolveUrl<Locale extends string>(
	opened: string | UrlParts,
	tools: ResolveTools<Locale>,
): Promise<ResolvedUrl<Locale>> {
	const { detectLocale, saveLocale, urls } = tools;

	// The comments follow one reader. English is the default language, and has no prefix. The reader saved French
	// before, and now opens "/en/about?page=2".

	// { pathname: "/en/about", locale: "en", path: "/about", rest: "?page=2" }
	const url = urls.delocalize(opened);
	// "/about?page=2": the page, without its language.
	const path = url.path + url.rest;

	// Gives the right URL of this page in a language, or undefined when the reader is already there.
	// - redirectFor("en") is "/about?page=2", because English has no prefix.
	// - redirectFor("fr") is "/fr/about?page=2".
	const redirectFor = (locale: Locale) => {
		// "/about" for "en", and "/fr/about" for "fr".
		const target = urls.localize(url.path, locale);
		// The query is added back, so "?page=2" is not lost.
		return isSamePath(target, url.pathname) ? undefined : target + url.rest;
	};

	// Which language would they get without the one in the URL? { locale: "fr", from: "persist" }
	const detected = await detectLocale();

	// Case 1: no language in the URL, such as "/about". Our reader has "en", so this is skipped.
	// "/about" goes to "/fr/about". Nothing to save: the language comes from what is saved, or is only a guess.
	if (url.locale === undefined) {
		return { ...detected, path, redirect: redirectFor(detected.locale) };
	}

	// Case 2: a language in the URL. It wins, so our reader gets "en", and not the French they saved.
	const { locale } = url;

	// Step 1: save English, unless they would get it anyway. Here, they would get French, so it is saved.
	const isKnown = detected.locale === locale;
	const isSaved = isKnown || (await saveLocale(locale));

	// Step 2: the right URL. "/about?page=2", because English has no prefix.
	const redirect = redirectFor(locale);
	// True: "/about" does not say "en" anymore. False for "/FR/about", which only becomes "/fr/about".
	const losesLocale =
		redirect !== undefined && urls.delocalize(redirect).locale === undefined;

	// Step 3: would they still get English on "/about"? Yes, in two cases:
	// - They already did, before the URL said so.
	// - English was saved, and replaced another saved language. So we know that saving works for them.
	// If nothing was saved before, their browser may refuse cookies. Then "/about" could lead back to French.
	const keepsLocale = isKnown || (isSaved && detected.from === "persist");

	return {
		locale,
		from: "url",
		// "/en/about" in the default language, and nothing was chosen: another language can still be offered.
		// "/ar/about" was opened in Arabic, so nothing is.
		suggested: isKnown ? detected.suggested : undefined,
		path,
		// Our reader goes to "/about?page=2". Without step 3, they stay on "/en/about", so they can read English.
		redirect: losesLocale && !keepsLocale ? undefined : redirect,
	};
}
