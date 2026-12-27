import { createCatalog, createI18nMiddleware } from "@intlstack/react-router";

import en from "./messages/en.json";
import { config, routing } from "./routing.ts";

const catalog = createCatalog({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});

export const { i18n, middleware: localize } = createI18nMiddleware({
	catalog,
	routing,
});
