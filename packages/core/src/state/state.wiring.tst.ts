import { expect, it } from "tstyche";

import { defineConfig } from "../config/define-config.ts";
import { createCatalog } from "../messages/catalogs/create-catalog.ts";
import type { Translate } from "../messages/translator/translator.types.ts";
import { createI18n } from "./state.wiring.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const en = { title: "", cart: { items: "" } };

it("types the keys by the default language, loaded or not", () => {
	type Expected = Translate<"title" | "cart.items", typeof en>;

	expect(createI18n({ config, messages: { en } }).t).type.toBe<Expected>();
	expect(
		createI18n({ config, messages: { en: async () => en } }).t,
	).type.toBe<Expected>();
	expect(
		createI18n({
			config,
			messages: { en: async () => ({ default: en }) },
		}).t,
	).type.toBe<Expected>();
});

it("changes only to a language of the app", () => {
	const i18n = createI18n({ config, messages: { en } });

	expect(i18n.setLocale).type.toBeCallableWith("fr");
	expect(i18n.setLocale).type.not.toBeCallableWith("de");
	expect(createI18n).type.not.toBeCallableWith({
		config,
		messages: { de: en },
	});
});

it("infers keys, locales and formats from a shared catalog", () => {
	const settings = defineConfig({
		locales: ["en", "fr"],
		defaultLocale: "en",
		formats: { number: { price: { style: "currency", currency: "EUR" } } },
	});
	const catalog = createCatalog({
		config: settings,
		messages: { en: async () => ({ default: en }) },
	});
	const app = createI18n({ catalog });
	expect(app.t).type.toBe<Translate<"title" | "cart.items", typeof en>>();
	expect(app.locale).type.toBe<"en" | "fr">();
	expect(app.config.formats).type.toBe<typeof settings.formats>();
	expect(createI18n).type.not.toBeCallableWith({
		catalog,
		config: settings,
		messages: { en },
	});
});

it("keeps static catalog keys", () => {
	const catalog = createCatalog({ config, messages: { en } });
	expect(createI18n({ catalog }).t).type.toBe<
		Translate<"title" | "cart.items", typeof en>
	>();
});

it("extends the current instance's keys only after the addition succeeds", async () => {
	const app = createI18n({ config, messages: { en } });
	const checkout = createCatalog({
		config,
		messages: { en: { pay: "Pay {price, number}" } },
	});
	const page = await app.addBundles({ checkout });
	expect(app.t).type.not.toBeCallableWith("checkout.pay", { price: 1 });
	expect(page.t).type.toBeCallableWith("checkout.pay", { price: 1 });
	expect(page.t).type.not.toBeCallableWith("checkout.pay", { price: "1" });
	expect(page.t).type.toBeCallableWith("cart.items");
});
