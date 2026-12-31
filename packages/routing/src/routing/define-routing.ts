import { IntlstackError } from "intlstack";

import { acceptLanguage } from "../locale/accept-language.ts";
import { createClientPersistence } from "../locale/client-persistence.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { findLocale } from "../locale/find-locale.ts";
import { createClientSources, createServerSources } from "../locale/sources.ts";
import { resolveRequest } from "../request/resolve-request.ts";
import { resolveUrl } from "../request/resolve-url.ts";
import { createDomains } from "../urls/domains.ts";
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

	// A newer navigation supersedes a lookup even if it needs no write.
	let latestRequestId = 0;
	const persistence = createClientPersistence(config);

	return {
		delocalizeUrl: (url) => {
			const { locale, path, rest } = urls.delocalize(url);
			return { locale, path: path + rest };
		},
		localizeUrl: (path, locale) =>
			appPath.test(path) ? urls.localize(path, locale) : path,
		alternateLinks: (url, { basePath = "", xDefault } = {}) => {
			const page = new URL(url);
			if (!["http:", "https:"].includes(page.protocol))
				throw new IntlstackError("INVALID_VALUE", { detail: page.protocol });
			// Match the deployment path before reading a locale prefix or translated slug.
			const base = basePath.replace(/\/$/u, "");
			const { path, canHaveLocale, domainBase } = urls.delocalize(page, base);
			if (!canHaveLocale || (base && !domainBase)) return [];
			// The search identifies the page. A fragment only points inside it.
			const destination = (locale: Locale, includePrefix?: boolean) => {
				const target = urls.localize(path, locale, includePrefix) + page.search;
				return domains
					? domains.switchTo(target, locale, base)
					: page.origin + base + target;
			};

			const links = config.locales.map((locale) => ({
				rel: "alternate" as const,
				hrefLang: locale,
				href: destination(locale),
			}));
			// A cookie alone cannot identify a translation to a crawler.
			if (new Set(links.map((link) => link.href)).size !== links.length)
				return [];
			return [
				...links,
				{
					rel: "alternate",
					hrefLang: "x-default",
					href: destination(
						config.defaultLocale,
						xDefault === "defaultLocale" ? undefined : false,
					),
				},
			];
		},
		server: {
			findLocale: (request) => {
				const { locale, path } = urls.delocalize(request.url);
				const pathSettings = settingsFor(path);
				return findLocale(
					pathSettings,
					createServerSources(pathSettings, request),
					locale,
				);
			},
			resolveRequest: (request) => {
				const page = urls.delocalize(request.url);
				const pathSettings = settingsFor(page.path);
				const sources = createServerSources(pathSettings, request);
				return resolveRequest(request, page, {
					config,
					persist: pathSettings.persist,
					urls,
					findLocale: (urlLocale) =>
						findLocale(pathSettings, sources, urlLocale),
				});
			},
		},
		client: {
			findLocale: (url) => {
				const { locale, path } = urls.delocalize(url);
				const pathSettings = settingsFor(path);
				return findLocale(
					pathSettings,
					createClientSources(pathSettings),
					locale,
				);
			},
			resolveUrl: async (url) => {
				latestRequestId += 1;
				const requestId = latestRequestId;
				const page = urls.delocalize(url);
				const pathSettings = settingsFor(page.path);
				const sources = createClientSources(
					pathSettings,
					persistence.readAfterWrite,
				);
				return resolveUrl(page, {
					urls,
					findLocale: (urlLocale) =>
						findLocale(pathSettings, sources, urlLocale),
					saveLocale: (locale) =>
						requestId === latestRequestId &&
						persistence.saveLocale(pathSettings.persist, locale),
				});
			},
			changeLocale: async (url, locale) => {
				latestRequestId += 1;
				// From "/fr/about?page=2" to English: the page is "/about?page=2", and its URL is the same.
				const { path, rest } = urls.delocalize(url);
				await persistence.saveLocale(settingsFor(path).persist, locale);
				const target = urls.localize(path + rest, locale);
				return domains ? domains.switchTo(target, locale) : target;
			},
		},
	};
}
