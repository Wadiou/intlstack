import { createCatalog, hasLocale, type LocaleTools } from "@intlstack/next";
import { notFound } from "next/navigation";
import { locale } from "next/root-params";

import en from "./messages/en.json";
import { config } from "./routing.ts";

const catalog = createCatalog({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});

export type AppTools = LocaleTools<typeof catalog>;

/** The texts and formats of the page, for Server Components. */
export async function getI18n() {
	const current = await locale();
	// "/de/about" is a 404.
	if (!hasLocale(config.locales, current)) notFound();

	return catalog.forLocale(current);
}
