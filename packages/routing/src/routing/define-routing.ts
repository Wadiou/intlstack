import { acceptLanguage } from "../locale/accept-language.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { detectLocale } from "../locale/detect-locale.ts";
import { saveClientLocale } from "../locale/save-locale.ts";
import { clientSources, serverSources } from "../locale/sources.ts";
import { resolveRequest } from "../request/resolve-request.ts";
import { createLocalizedUrls } from "../urls/localized-urls.ts";
import type { Routing, RoutingSettings } from "./routing.types.ts";

/** A path of the app: it starts with one slash. Two lead to another site. */
const appPath = /^\/(?!\/)/u;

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
	const { config, prefix = "as-needed", firstVisit = "redirect" } = settings;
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
	const detection = {
		config,
		closestLocale: createClosestLocale(config.locales),
		firstVisit,
	};

	return {
		delocalizeUrl: (url) => {
			const { locale, path, rest } = urls.delocalize(url);
			return { locale, path: path + rest };
		},
		localizeUrl: (path, locale) =>
			appPath.test(path) ? urls.localize(path, locale) : path,
		server: {
			findLocale: async (request) => {
				// The URL wins. The cookie and the browser are only asked when it has no language.
				const { locale } = urls.delocalize(request.url);
				if (locale !== undefined)
					return { locale, from: "url", suggested: undefined };
				return detectLocale(detection, serverSources(places, request));
			},
			resolveRequest: (request) =>
				resolveRequest(request, {
					config,
					persist,
					urls,
					detectLocale: () =>
						detectLocale(detection, serverSources(places, request)),
				}),
		},
		client: {
			findLocale: async (url) => {
				// The same order as on the server. Only what is read changes.
				const { locale } = urls.delocalize(url);
				if (locale !== undefined)
					return { locale, from: "url", suggested: undefined };
				return detectLocale(detection, clientSources(places));
			},
			changeLocale: async (url, locale) => {
				await saveClientLocale(config, persist, locale);
				// From "/fr/about?page=2" to English: the page is "/about?page=2", and its URL is the same.
				const { path, rest } = urls.delocalize(url);
				return urls.localize(path + rest, locale);
			},
		},
	};
}
