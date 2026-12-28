import { expect, it } from "tstyche";

import {
	createCatalog,
	defineConfig,
	type LocaleTools,
	type Translate,
} from "../../index.ts";
import { createI18n } from "../../state/index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const en = { cart: { title: "Cart" } };
const fr = { default: "Par défaut" };
const catalog = createCatalog({
	config,
	messages: { en: async () => ({ default: en }), fr: async () => fr },
});

it("keeps the keys of a default group with siblings", async () => {
	const source = { default: en, title: "Store" };
	const shop = createCatalog({ config, messages: { en: async () => source } });
	const { t, messages } = await shop.forLocale("en");
	expect(t).type.toBe<
		Translate<"default.cart.title" | "title", typeof source>
	>();
	expect(messages.en).type.toBe<typeof source>();
});

it("accepts only configured locales and valid sources", () => {
	expect(catalog.forLocale).type.toBeCallableWith("en");
	expect(catalog.forLocale).type.not.toBeCallableWith("de");
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		messages: { en, de: en },
	});
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		messages: { en: async () => 42 },
	});
});

it("gives a promise when a locale is downloaded, with the keys of the default one", async () => {
	expect(catalog.forLocale("fr")).type.toBeAssignableTo<Promise<unknown>>();
	const { t } = await catalog.forLocale("fr");
	expect(t).type.toBe<Translate<"cart.title", typeof en>>();
});

it("answers at once when every locale is included, with the named styles", () => {
	const shop = createCatalog({
		config: defineConfig({
			locales: ["en"],
			defaultLocale: "en",
			formats: { number: { price: { style: "currency", currency: "EUR" } } },
		}),
		messages: { en },
	});
	const { t, format } = shop.forLocale("en");
	expect(t).type.toBe<Translate<"cart.title", typeof en>>();
	expect(format.number).type.toBeCallableWith(1, "price");
	expect(format.number).type.not.toBeCallableWith(1, "cost");
});

it("names the tools of a catalog, downloaded or not", () => {
	const shop = createCatalog({ config, messages: { en } });
	expect<LocaleTools<typeof shop>["t"]>().type.toBe<
		Translate<"cart.title", typeof en>
	>();
	expect<LocaleTools<typeof catalog>["t"]>().type.toBe<
		Translate<"cart.title", typeof en>
	>();
	expect<LocaleTools<typeof catalog>["locale"]>().type.toBe<"en" | "fr">();
});

it("types the messages, so `createI18n` has the same keys", async () => {
	const { messages } = await catalog.forLocale("fr");
	expect(messages.en).type.toBe<typeof en>();
	expect(messages.fr).type.toBe<typeof fr | undefined>();
	expect(createI18n({ config, messages }).t).type.toBe<
		Translate<"cart.title", typeof en>
	>();
});
