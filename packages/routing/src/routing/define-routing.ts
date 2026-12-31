import { IntlstackError } from "intlstack";

import { acceptLanguage } from "../locale/accept-language.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { findLocale } from "../locale/find-locale.ts";
import { resolveRequest } from "../request/resolve-request.ts";
import { createDomains } from "../urls/domains.ts";
import { createLocalizedUrls } from "../urls/localized-urls.ts";
import { coversPath } from "../urls/paths.ts";
import { createAlternateLinks } from "./alternate-links.ts";
import { createClientRouting } from "./client-routing.ts";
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
	const {
		config,
		prefix = settings.domains ? "never" : "as-needed",
		overrides = [],
		persist: defaultPersist = [cookie()],
		infer: defaultInfer = [acceptLanguage()],
		firstVisit = "redirect",
	} = settings;
	const domains =
		settings.domains && createDomains(config.locales, settings.domains);
	const urls = createLocalizedUrls<Locale>({
		locales: config.locales,
		hasPrefix: (locale) =>
			prefix === "always" ||
			(prefix === "as-needed" && locale !== config.defaultLocale),
		prefixes: settings.prefixes,
		pathnames: settings.pathnames,
		inferPathLocale: prefix === "never" && !domains,
		domain: domains?.lookup,
		ignore: settings.ignore ?? [],
	});
	const closestLocale = createClosestLocale(config.locales);
	// The language of a reader is kept in the URL or in a place. With neither, it is lost on the next page.
	if (!domains && prefix === "never" && defaultPersist.length === 0) {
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
			persist: rule?.persist ?? defaultPersist,
			infer: rule?.infer ?? defaultInfer,
			firstVisit: rule?.firstVisit ?? firstVisit,
		};
	};

	return {
		delocalizeUrl: (url) => {
			const { locale, path, rest } = urls.delocalize(url);
			return { locale, path: path + rest };
		},
		localizeUrl: (path, locale) =>
			appPath.test(path) ? urls.localize(path, locale) : path,
		alternateLinks: createAlternateLinks(config, urls, domains),
		server: {
			findLocale: (request) => {
				const { locale, path } = urls.delocalize(request.url);
				return findLocale(settingsFor(path), locale, { request });
			},
			resolveRequest: (request) => {
				const page = urls.delocalize(request.url);
				return resolveRequest(request, page, settingsFor(page.path), urls);
			},
		},
		client: createClientRouting(config, urls, settingsFor, domains),
	};
}
