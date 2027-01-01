import { IntlstackError, type Config } from "intlstack";

import type { Domains } from "../urls/domains.ts";
import type { LocalizedUrls } from "../urls/localized-urls.ts";
import type { Routing } from "./routing.types.ts";

/**
 * Generate reciprocal hreflang links from the canonical page without reading preferences.
 * @param config - Languages and fallback destination
 * @param urls - Prefix and pathname rules
 * @param domains - Optional deployment origins
 * @returns The alternate links for one absolute page URL
 */
export function createAlternateLinks<Locale extends string>(
	config: Config<Locale>,
	urls: LocalizedUrls<Locale>,
	domains?: Domains<Locale>,
): Routing<Locale>["alternateLinks"] {
	return (url, { basePath = "", xDefault } = {}) => {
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
	};
}
