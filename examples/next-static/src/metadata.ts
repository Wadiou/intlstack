import type { Metadata } from "next";

import { routing } from "./routing.ts";

/** Set SITE_ORIGIN at build time to publish absolute links for each exported page. */
export function pageMetadata(path: string): Metadata {
	const origin = process.env.SITE_ORIGIN;
	if (!origin) return {};
	const links = routing.alternateLinks(new URL(path, origin), {
		xDefault: "defaultLocale",
	});
	const languages = Object.fromEntries(
		links.map(({ hrefLang, href }) => [hrefLang, href]),
	);
	return { alternates: { languages } };
}
