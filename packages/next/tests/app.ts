import { createI18n, defineConfig } from "../src/index.ts";

export const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
});

/** The state of a page of the test app. */
export const createAppI18n = (locale: "en" | "fr") =>
	createI18n({
		config,
		locale,
		messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
	});

declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}
