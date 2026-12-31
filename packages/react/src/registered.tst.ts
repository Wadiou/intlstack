import { describe, expect, it } from "tstyche";
// The app of the specs is registered here.

import { useFormatter, useLocale, useTranslations } from "./index.ts";

describe("the registered app", () => {
	it("types the keys", () => {
		expect(useTranslations()).type.toBeCallableWith("cart.total.label");
		expect(useTranslations()).type.not.toBeCallableWith("cart");
	});

	it("types the groups, and the keys inside one", () => {
		expect(useTranslations).type.not.toBeCallableWith("title");
		expect(useTranslations("cart.total")).type.toBeCallableWith("label");
		expect(useTranslations("cart.total")).type.not.toBeCallableWith("title");
	});

	it("types the languages and the styles", () => {
		expect(useLocale().pending).type.toBe<"en" | "fr" | undefined>();
		expect(useLocale().setLocale).type.toBeCallableWith("fr");
		expect(useLocale().setLocale).type.not.toBeCallableWith("de");
		expect(useLocale().locale).type.toBe<"en" | "fr">();
		expect(useFormatter().number).type.toBeCallableWith(5, "money");
		expect(useFormatter().number).type.not.toBeCallableWith(5, "mony");
	});
});

it("uses the registered literal messages in hooks and namespaces", () => {
	const cart = useTranslations("cart");
	expect(cart).type.toBeCallableWith("items", { count: 2 });
	expect(cart).type.not.toBeCallableWith("items");
	expect(useTranslations()).type.not.toBeCallableWith("cart.items", {
		count: false,
	});
	expect(useTranslations().rich).type.not.toBeCallableWith("terms", {
		name: "Sam",
	});
	expect(useTranslations().rich).type.toBeCallableWith("terms", {
		name: "Sam",
		link: () => null,
		b: () => null,
	});
});

it("types lazy bundles without changing the root provider type", () => {
	const t = useTranslations("checkout");
	expect(t).type.toBeCallableWith("pay", { price: 5 });
	expect(t).type.not.toBeCallableWith("pay");
	expect(t).type.not.toBeCallableWith("title");
	expect(t.rich).type.toBeCallableWith("terms", { link: () => null });
	expect(useTranslations()).type.not.toBeCallableWith("checkout.pay", {
		price: false,
	});
});
