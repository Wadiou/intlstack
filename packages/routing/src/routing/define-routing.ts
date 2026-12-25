import { createLocalizedUrls } from "../urls/localized-urls.ts";
import type { Routing, RoutingSettings } from "./routing.types.ts";

/** A path of the app: it starts with one slash. Two lead to another site. */
const appPath = /^\/(?!\/)/u;

/**
 * Checks the routing of an app, and gives the functions that put a language in its URLs, and take it out.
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
	const urls = createLocalizedUrls<Locale>({
		locales: config.locales,
		hasPrefix: (locale) =>
			prefix === "always" ||
			(prefix === "as-needed" && locale !== config.defaultLocale),
		prefixes: settings.prefixes,
		ignore: settings.ignore ?? [],
	});

	return {
		delocalizeUrl: (url) => {
			const { locale, path, rest } = urls.delocalize(
				typeof url === "string" ? url : url.pathname + url.search + url.hash,
			);
			return { locale, path: path + rest };
		},
		localizeUrl: (path, locale) =>
			appPath.test(path) ? urls.localize(path, locale) : path,
	};
}
