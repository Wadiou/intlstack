import {
	createCatalog,
	defineConfig,
	defineRouting,
	localStorage,
} from "@intlstack/react-router";

import en from "./messages/en.json";

export const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

// Only the browser needs to remember this choice.
export const routing = defineRouting({ config, persist: [localStorage()] });

export const catalog = createCatalog({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});
