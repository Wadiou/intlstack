import {
	createCatalog,
	createI18n,
	defineConfig,
	type MessageSource,
} from "../src/index.ts";

export const config = defineConfig({
	defaultLocale: "en",
	locales: ["en", "fr"],
});

export const fr = { title: "Boutique" };

/** The i18n of the app, which starts in English. French can be a download. */
export const createAppI18n = (french: MessageSource = fr) =>
	createI18n({ config, messages: { en: { title: "Shop" }, fr: french } });

export const checkout = createCatalog({
	config,
	messages: { en: { pay: "Pay" }, fr: async () => ({ pay: "Payer" }) },
});

/** Registered as an app does it, so the specs are typed like one. */
declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
		bundles: { checkout: typeof checkout };
	}
}
