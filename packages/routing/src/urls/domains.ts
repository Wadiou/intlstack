import { IntlstackError } from "intlstack";

import type { UrlParts } from "./localized-urls.ts";

/**
 * Use the platform URL parser for host names, ports, Unicode and protocol handling.
 * @param locales - Locales of the app
 * @param domains - Dedicated hostname or absolute deployment URL for each locale
 * @returns Lookups for incoming requests and explicit language switches
 */
export function createDomains<Locale extends string>(
	locales: readonly Locale[],
	domains: Readonly<Record<Locale, string>>,
) {
	const hosts = new Map<string, { locale: Locale; base: string }>();
	const destinations = new Map<Locale, URL>();
	for (const locale of locales) {
		const value = domains[locale];
		if (!value) throw new IntlstackError("INVALID_VALUE", { detail: locale });
		const address = value.includes("://") ? value : `https://${value}`;
		let url: URL;
		try {
			url = new URL(address);
		} catch {
			throw new IntlstackError("INVALID_VALUE", { detail: value });
		}

		if (
			!["http:", "https:"].includes(url.protocol) ||
			url.username ||
			url.password ||
			url.search ||
			url.hash ||
			hosts.has(url.host)
		)
			throw new IntlstackError("INVALID_VALUE", { detail: value });
		hosts.set(url.host, { locale, base: url.pathname.replace(/\/$/u, "") });
		destinations.set(locale, url);
	}

	return {
		lookup: (input: string | UrlParts) => {
			if (typeof input !== "string")
				return hosts.get(input.host?.toLowerCase() ?? "");
			if (input.startsWith("/")) return;
			try {
				return hosts.get(new URL(input).host);
			} catch {
				// Relative paths carry no host.
			}
		},
		switchTo: (path: string, locale: Locale, basePath = "") => {
			const base = destinations.get(locale);
			if (!base) return path;
			// The configured origin owns the destination, even for paths beginning with slashes.
			const target = new URL(base.origin + path);
			target.pathname =
				(base.pathname.replace(/\/$/u, "") || basePath) + target.pathname;
			return target.href;
		},
	};
}
