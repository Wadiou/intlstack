import { IntlstackError } from "intlstack";

import { acceptLanguage } from "../locale/accept-language.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { detectLocale } from "../locale/detect-locale.ts";
import { saveClientLocale } from "../locale/save-locale.ts";
import { clientSources, serverSources } from "../locale/sources.ts";
import { resolveRequest } from "../request/resolve-request.ts";
import { resolveUrl } from "../request/resolve-url.ts";
import { createLocalizedUrls } from "../urls/localized-urls.ts";
import { coversPath } from "../urls/paths.ts";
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
 * @throws `INVALID_PREFIX`, `DUPLICATE_PREFIX` or `NO_PERSIST`
 */
export function defineRouting<Locale extends string>(
	settings: RoutingSettings<Locale>,
): Routing<Locale> {
	const { config, prefix = "as-needed", overrides = [] } = settings;
	const urls = createLocalizedUrls<Locale>({
		locales: config.locales,
		hasPrefix: (locale) =>
			prefix === "always" ||
			(prefix === "as-needed" && locale !== config.defaultLocale),
		prefixes: settings.prefixes,
		ignore: settings.ignore ?? [],
	});
	const closestLocale = createClosestLocale(config.locales);
	const usual = {
		persist: settings.persist ?? [cookie()],
		infer: settings.infer ?? [acceptLanguage()],
		firstVisit: settings.firstVisit ?? "redirect",
	};
	// The language of a reader is kept in the URL or in a place. With neither, it is lost on the next page.
	if (prefix === "never" && usual.persist.length === 0) {
		throw new IntlstackError("NO_PERSIST");
	}

	// The settings of a path without its language, such as "/admin/users".
	const settingsFor = (path: string) => {
		// { paths: ["/admin"], infer: [] }, or undefined when no rule covers the path.
		const rule = overrides.find(({ paths }) => coversPath(paths, path));
		return {
			config,
			closestLocale,
			// What the rule leaves out is the same as in the rest of the app.
			persist: rule?.persist ?? usual.persist,
			infer: rule?.infer ?? usual.infer,
			firstVisit: rule?.firstVisit ?? usual.firstVisit,
		};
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
				const { locale, path } = urls.delocalize(request.url);
				if (locale !== undefined) {
					return { locale, from: "url", suggested: undefined };
				}
				const forPath = settingsFor(path);
				return detectLocale(forPath, serverSources(forPath, request));
			},
			resolveRequest: (request) => {
				const forPath = settingsFor(urls.delocalize(request.url).path);
				return resolveRequest(request, {
					config,
					persist: forPath.persist,
					urls,
					detectLocale: () =>
						detectLocale(forPath, serverSources(forPath, request)),
				});
			},
		},
		client: {
			findLocale: async (url) => {
				// The same order as on the server. Only what is read changes.
				const { locale, path } = urls.delocalize(url);
				if (locale !== undefined) {
					return { locale, from: "url", suggested: undefined };
				}
				const forPath = settingsFor(path);
				return detectLocale(forPath, clientSources(forPath));
			},
			resolveUrl: (url) => {
				const forPath = settingsFor(urls.delocalize(url).path);
				return resolveUrl(url, {
					urls,
					detectLocale: () => detectLocale(forPath, clientSources(forPath)),
					saveLocale: (locale) =>
						saveClientLocale(config, forPath.persist, locale),
				});
			},
			changeLocale: async (url, locale) => {
				// From "/fr/about?page=2" to English: the page is "/about?page=2", and its URL is the same.
				const { path, rest } = urls.delocalize(url);
				await saveClientLocale(config, settingsFor(path).persist, locale);
				return urls.localize(path + rest, locale);
			},
		},
	};
}
