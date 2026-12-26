import { createI18n, defineConfig } from "../src/index.ts";

export const config = defineConfig({
	defaultLocale: "en",
	locales: ["en", "fr"],
});

/** The i18n of the app, in a language. */
export const i18nIn = (locale: "en" | "fr") =>
	createI18n({
		config,
		locale,
		messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
	});

/** Registered as an app does it, so the specs are typed like one. */
declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof i18nIn>;
	}
}
