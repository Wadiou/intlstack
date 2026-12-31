import type { Config } from "intlstack";

import { createClientPersistence } from "../locale/client-persistence.ts";
import { findLocale, type LocaleSettings } from "../locale/find-locale.ts";
import { resolveUrl } from "../request/resolve-url.ts";
import type { Domains } from "../urls/domains.ts";
import type { LocalizedUrls } from "../urls/localized-urls.ts";
import type { Routing } from "./routing.types.ts";

/**
 * Own the navigation order and browser writes for one router.
 * @param config - Provider error handling
 * @param urls - Localized path rules
 * @param settingsFor - Select providers by canonical path
 * @param domains - Optional destination hosts
 * @returns The browser operations exposed by the router
 */
export function createClientRouting<Locale extends string>(
	config: Config<Locale>,
	urls: LocalizedUrls<Locale>,
	settingsFor: (path: string) => LocaleSettings<Locale>,
	domains?: Domains<Locale>,
): Routing<Locale>["client"] {
	const persistence = createClientPersistence(config);
	let latestNavigation = 0;
	return {
		findLocale: (url) => {
			const { locale, path } = urls.delocalize(url);
			return findLocale(settingsFor(path), locale);
		},
		resolveUrl: async (url) => {
			// Even a navigation that needs no write supersedes previous lookups.
			latestNavigation += 1;
			const navigation = latestNavigation;
			const page = urls.delocalize(url);
			const settings = settingsFor(page.path);
			const preference = await findLocale(settings, undefined, persistence);
			return resolveUrl(
				page,
				urls,
				preference,
				(locale) =>
					navigation === latestNavigation &&
					persistence.saveLocale(settings.persist, locale),
			);
		},
		changeLocale: async (url, locale) => {
			latestNavigation += 1;
			const { path, rest } = urls.delocalize(url);
			const target = urls.localize(path + rest, locale);
			await persistence.saveLocale(settingsFor(path).persist, locale);
			return domains ? domains.switchTo(target, locale) : target;
		},
	};
}
