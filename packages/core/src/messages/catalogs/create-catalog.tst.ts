import { expect, it } from "tstyche";

import {
	createCatalog,
	createTranslator,
	defineConfig,
	type Translate,
} from "../../index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const en = { cart: { title: "Cart" } };
const fr = { default: "Par défaut" };
const catalog = createCatalog({
	config,
	messages: { en: async () => ({ default: en }), fr: async () => fr },
});

it("preserves the default module's keys and optional fallback messages", async () => {
	const messages = await catalog.load("fr");
	expect(messages.en).type.toBe<typeof en>();
	expect(messages.fr).type.toBe<typeof fr | undefined>();
	const t = createTranslator({ config, locale: "fr", messages });
	expect(t).type.toBe<Translate<"cart.title">>();
});

it("accepts only configured locales and valid sources", () => {
	expect(catalog.load).type.toBeCallableWith("en");
	expect(catalog.load).type.not.toBeCallableWith("de");
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		messages: { en, de: en },
	});
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		messages: { en: async () => 42 },
	});
});
