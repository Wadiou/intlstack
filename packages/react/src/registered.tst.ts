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
		expect(useLocale().locale).type.toBe<"en" | "fr">();
		expect(useFormatter().number).type.toBeCallableWith(5, "money");
		expect(useFormatter().number).type.not.toBeCallableWith(5, "mony");
	});
});
