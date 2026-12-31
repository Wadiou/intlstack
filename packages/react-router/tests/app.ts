import {
	createCatalog,
	createI18n,
	defineConfig,
	type LocaleTools,
} from "../src/index.ts";

export const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
});
export const en = {
	common: { title: "Shop" },
	about: { name: "About" },
} as const;
export const fr = {
	common: { title: "Boutique" },
	about: { name: "À propos" },
} as const;
const common = createCatalog({
	config,
	messages: { en: en.common, fr: async () => fr.common },
});
const about = createCatalog({
	config,
	messages: { en: en.about, fr: async () => fr.about },
});
export const catalog = createCatalog({ config, bundles: { common, about } });

export function createPage(
	data: Pick<LocaleTools<typeof catalog>, "locale" | "messages">,
) {
	return createI18n({ config, ...data });
}

declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof createPage>;
	}
}
