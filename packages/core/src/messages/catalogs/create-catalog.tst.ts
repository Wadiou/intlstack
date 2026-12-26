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

it("keeps lazy keys and limits synchronous access to static catalogs", async () => {
	const reader = await catalog.get({ locale: "fr" });
	expect(reader.t).type.toBe<Translate<"cart.title">>();
	expect(catalog.get).type.not.toBeCallableWith({ locale: "de" });
	expect<Extract<"getSync", keyof typeof catalog>>().type.toBe<never>();
});

it("infers static keys and named styles for both access methods", async () => {
	const shop = createCatalog({
		config: defineConfig({
			locales: ["en"],
			defaultLocale: "en",
			formats: { number: { price: { style: "currency", currency: "EUR" } } },
		}),
		messages: { en },
	});
	const reader = shop.getSync({ locale: "en" });
	expect(reader.t).type.toBe<Translate<"cart.title">>();
	expect(reader.format.number).type.toBeCallableWith(1, "price");
	expect(reader.format.number).type.not.toBeCallableWith(1, "cost");
	expect(shop.getSync).type.not.toBeCallableWith({ locale: "fr" });
	expect(await shop.get({ locale: "en" })).type.toBe<typeof reader>();
});
