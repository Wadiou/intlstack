import {
	createI18n,
	defineConfig,
	defineRouting,
	localStorage,
} from "@intlstack/tanstack-react";

import en from "./messages/en.json";

const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

/** English has no prefix: "/about" and "/fr/about". Saved in the browser, because there is no server to read a cookie. */
export const routing = defineRouting({ config, persist: [localStorage()] });

/** One for the whole app, because there is no server. The other languages are only downloaded when they are needed. */
export const i18n = createI18n({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});

declare module "@intlstack/tanstack-react" {
	interface Register {
		i18n: typeof i18n;
	}
}
