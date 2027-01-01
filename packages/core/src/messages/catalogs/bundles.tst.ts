import { expect, it } from "tstyche";

import { createCatalog, defineConfig } from "../../index.ts";
import { createI18n } from "../../state/index.ts";

const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
	formats: { number: { money: { style: "currency", currency: "EUR" } } },
});
const common = createCatalog({
	config,
	messages: { en: { hi: "Hello {name}" } },
});
const checkout = createCatalog({
	config,
	messages: {
		en: { pay: "Pay {n, number}" },
		fr: async () => ({ pay: "Payer {n,number}" }),
	},
});

it("keeps inline catalogs synchronous and preserves placeholders and styles", () => {
	const { t, format, messages } = createCatalog({
		config,
		bundles: { common },
	}).forLocale("fr");
	expect(t).type.toBeCallableWith("common.hi", { name: "Jo" });
	expect(t).type.not.toBeCallableWith("common.hi");
	expect(t).type.not.toBeCallableWith("hi", { name: "Jo" });
	expect(format.number).type.toBeCallableWith(1, "money");
	expect(messages).type.toHaveProperty("en");
	expect(messages).type.not.toHaveProperty("fr");
});

it("preserves nested namespaces and numeric arguments in the state instance", async () => {
	const shop = createCatalog({ config, bundles: { default: checkout } });
	const catalog = createCatalog({ config, bundles: { common, shop } });
	expect(catalog.forLocale("en")).type.toBeAssignableTo<Promise<unknown>>();
	const { t } = await catalog.forLocale("fr");
	expect(t).type.toBeCallableWith("shop.default.pay", { n: 2 });
	const app = createI18n({ catalog });
	expect(app.t).type.toBeCallableWith("shop.default.pay", { n: 2 });
	expect(app.t).type.not.toBeCallableWith("shop.default.pay", { n: "bad" });
	expect(app.t).type.not.toBeCallableWith("checkout.pay", { n: 2 });
});

it("accepts only catalogs as bundles and keeps messages separate", () => {
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		bundles: { common },
		messages: { en: {} },
	});
	expect(createCatalog).type.not.toBeCallableWith({
		config,
		bundles: { common: { hi: "Hello" } },
	});
});

it("keeps the same typed keys and formats after hydrating a composed reader", async () => {
	const shop = createCatalog({ config, bundles: { common, checkout } });
	const reader = await shop.forLocale("fr");
	const hydrated = createI18n({
		config,
		locale: reader.locale,
		messages: reader.messages,
	});
	expect(hydrated.t).type.toBeCallableWith("common.hi", { name: "Jo" });
	expect(hydrated.t).type.not.toBeCallableWith("checkout.pay", { n: "2" });
	expect(reader.format.number).type.toBeCallableWith(2, "money");
	expect(reader.format.number).type.not.toBeCallableWith(2, "unknown");
});

it("preserves a lazy catalog when copied into a feature module", async () => {
	const feature = { ...checkout };
	const page = createCatalog({ config, bundles: { feature } });
	expect(page.forLocale("en")).type.toBeAssignableTo<Promise<unknown>>();
	const { t } = await page.forLocale("en");
	expect(t).type.toBeCallableWith("feature.pay", { n: 3 });
	expect(t).type.not.toBeCallableWith("feature.pay", { n: "bad" });
});
