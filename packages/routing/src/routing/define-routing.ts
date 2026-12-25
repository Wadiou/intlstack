import { acceptLanguage } from "../locale/accept-language.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { findPreferredLocale } from "../locale/find-preferred-locale.ts";
import type { RoutingRequest } from "../locale/locale.types.ts";
import { clientReaders, serverReaders } from "../locale/readers.ts";
import { saveClientLocale } from "../locale/save-locale.ts";
import { resolveRequest } from "../request/resolve-request.ts";
import { createLocalizedUrls } from "../urls/localized-urls.ts";
import type { Routing, RoutingSettings, UrlParts } from "./routing.types.ts";

/** A path of the app: it starts with one slash. Two lead to another site. */
const appPath = /^\/(?!\/)/u;

// `window.location` becomes "/fr/about?page=2#top".
const textOf = (url: string | UrlParts): string =>
	typeof url === "string" ? url : url.pathname + url.search + url.hash;

/**
 * Checks the routing of an app, and gives the functions that put a language in its URLs, take it out, and find the one of a request.
 *
 * **Details**
 *
 * The default language has no prefix unless `prefix` says so. A language is found in a URL whatever `prefix` is, so
 * an old link keeps its language after the setting changes.
 *
 * **Example** (English without a prefix, and French with one)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const routing = defineRouting({ config });
 *
 * routing.localizeUrl("/about", "fr"); // => "/fr/about"
 * routing.localizeUrl("/fr/about", "en"); // => "/about"
 * routing.delocalizeUrl("/fr/about"); // => { locale: "fr", path: "/about" }
 * ```
 *
 * @param settings - Config, and what the app wants to change
 * @returns The functions
 * @throws `INVALID_PREFIX` or `DUPLICATE_PREFIX`
 */
export function defineRouting<Locale extends string>(
	settings: RoutingSettings<Locale>,
): Routing<Locale> {
	const { config, prefix = "as-needed" } = settings;
	const { persist = [cookie()], infer = [acceptLanguage()] } = settings;
	const urls = createLocalizedUrls<Locale>({
		locales: config.locales,
		hasPrefix: (locale) =>
			prefix === "always" ||
			(prefix === "as-needed" && locale !== config.defaultLocale),
		prefixes: settings.prefixes,
		ignore: settings.ignore ?? [],
	});
	const places = { persist, infer };
	const closestLocale = createClosestLocale(config.locales);
	const findPreferred = (request: RoutingRequest) =>
		findPreferredLocale(config, closestLocale, serverReaders(places, request));

	return {
		delocalizeUrl: (url) => {
			const { locale, path, rest } = urls.delocalize(textOf(url));
			return { locale, path: path + rest };
		},
		localizeUrl: (path, locale) =>
			appPath.test(path) ? urls.localize(path, locale) : path,
		findLocale: async (request) => {
			const { locale } = urls.delocalize(request.url);
			// The URL wins. The cookie and the browser are only asked when it has no language.
			return locale === undefined
				? findPreferred(request)
				: { locale, from: "url" };
		},
		findClientLocale: async (url) => {
			const { locale } = urls.delocalize(textOf(url));
			// The same order as on a server. Only the places are read in another way.
			return locale === undefined
				? findPreferredLocale(config, closestLocale, clientReaders(places))
				: { locale, from: "url" };
		},
		changeLocale: async (url, locale) => {
			await saveClientLocale(config, persist, locale);
			// "/fr/about?page=2" is the page "/about?page=2". In English, it is "/about?page=2".
			const { path, rest } = urls.delocalize(textOf(url));
			return urls.localize(path + rest, locale);
		},
		resolveRequest: (request) =>
			resolveRequest(request, { config, persist, urls, findPreferred }),
	};
}
