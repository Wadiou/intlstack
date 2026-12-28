import { createCatalog, createI18n, defineConfig } from "../src/index.ts";

export const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
});

const common = createCatalog({
	config,
	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
});
const cart = createCatalog({
	config,
	messages: { en: { empty: "Empty" }, fr: { empty: "Vide" } },
});
const catalog = createCatalog({ config, bundles: { common, cart } });

/** Rebuild the client state from just the messages of the current page. */
export function createAppI18n(locale: "en" | "fr") {
	const { messages } = catalog.forLocale(locale);
	return createI18n({ config, locale, messages });
}

declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}
