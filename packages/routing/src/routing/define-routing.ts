import { IntlstackError } from "intlstack";

import { acceptLanguage } from "../locale/accept-language.ts";
import { createClosestLocale } from "../locale/closest-locale.ts";
import { cookie } from "../locale/cookie.ts";
import { findLocale } from "../locale/find-locale.ts";
import type { Persist } from "../locale/locale.types.ts";
import { saveClientLocale } from "../locale/save-locale.ts";
import { clientSources, serverSources } from "../locale/sources.ts";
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
	const usual = {
		persist: settings.persist ?? [cookie()],
		infer: settings.infer ?? [acceptLanguage()],
		firstVisit: settings.firstVisit ?? "redirect",
	};
	// The language of a reader is kept in the URL or in a place. With neither, it is lost on the next page.
	if (!domains && prefix === "never" && usual.persist.length === 0) {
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

	// Keep browser writes in order within this router. Server requests never share this queue.
	let latest: Promise<boolean> | undefined;
	const save = (persist: readonly Persist[], locale: Locale) => {
		const write = () => saveClientLocale(config, persist, locale);
		latest = latest ? latest.catch(() => false).then(write) : write();
		return latest;
	};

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
				const { locale: url, path } = urls.delocalize(request.url);
				const forPath = settingsFor(path);
				return findLocale(forPath, { url, ...serverSources(forPath, request) });
			},
			resolveRequest: (request) => {
				const forPath = settingsFor(urls.delocalize(request.url).path);
				return resolveRequest(request, {
					config,
					persist: forPath.persist,
					urls,
					findLocale: (url) =>
						findLocale(forPath, { url, ...serverSources(forPath, request) }),
				});
			},
		},
		client: {
			findLocale: (opened) => {
				// The same order as on the server. Only what is read changes.
				const { locale: url, path } = urls.delocalize(opened);
				const forPath = settingsFor(path);
				return findLocale(forPath, { url, ...clientSources(forPath) });
			},
			resolveUrl: (opened) => {
				const forPath = settingsFor(urls.delocalize(opened).path);
				const previous = latest;
				return resolveUrl(opened, {
					urls,
					findLocale: (url) =>
						findLocale(forPath, { url, ...clientSources(forPath) }),
					saveLocale: (locale) =>
						previous === latest
							? save(forPath.persist, locale)
							: Promise.resolve(false),
				});
			},
			changeLocale: async (url, locale) => {
				// From "/fr/about?page=2" to English: the page is "/about?page=2", and its URL is the same.
				const { path, rest } = urls.delocalize(url);
				await save(settingsFor(path).persist, locale);
				const target = urls.localize(path + rest, locale);
				return domains ? domains.switchTo(target, locale) : target;
			},
		},
	};
}
