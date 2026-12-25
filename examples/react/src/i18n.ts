import { createI18n, defineConfig } from "@intlstack/react";

import en from "./messages/en.json";

const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
	formats: { number: { money: { style: "currency", currency: "EUR" } } },
});

/** English is in the app. The others are downloaded when a reader chooses them. */
export const i18n = createI18n({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});

declare module "@intlstack/react" {
	interface Register {
		i18n: typeof i18n;
	}
}
