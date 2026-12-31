import { describe, expect, it } from "tstyche";

import { defineConfig } from "../config/define-config.ts";
import { createTranslator } from "./messages.wiring.ts";
import type { Translate } from "./translator/translator.types.ts";

/** Stands for the element of a framework. */
type Element = { readonly tag: string };

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const messages = {
	en: { title: "", cart: { items: "", total: { label: "" } } },
	fr: { title: "", extra: "" },
};
const t = createTranslator({ config, locale: "fr", messages });

describe("the keys", () => {
	it("are those of the default locale", () => {
		expect(t).type.toBe<
			Translate<"title" | "cart.items" | "cart.total.label", typeof messages.en>
		>();
	});

	it("are no typo, in rich too", () => {
		expect(t).type.not.toBeCallableWith("titel");
		expect(t.rich).type.not.toBeCallableWith("titel");
	});
});

describe("a group", () => {
	it("shortens the keys, however deep it is", () => {
		expect(
			createTranslator({
				config,
				locale: "en",
				messages,
				namespace: "cart.total",
			}),
		).type.toBe<Translate<"label", typeof messages.en.cart.total>>();
	});

	it("exists", () => {
		expect(createTranslator).type.not.toBeCallableWith({
			config,
			locale: "en",
			messages,
			namespace: "basket",
		});
	});
});

describe("the messages", () => {
	it("are of locales the app has", () => {
		expect(createTranslator).type.toBeCallableWith({
			config,
			locale: "en",
			messages: { en: {}, fr: {} },
		});
		expect(createTranslator).type.not.toBeCallableWith({
			config,
			locale: "en",
			messages: { en: {}, de: {} },
		});
	});
});

describe("rich", () => {
	it("gives texts and what the tags became", () => {
		expect(t.rich("title", { b: (): Element => ({ tag: "b" }) })).type.toBe<
			readonly (string | Element)[]
		>();
	});

	it("gives only texts when no tag makes something else", () => {
		expect(t.rich("title")).type.toBe<readonly string[]>();
		expect(t.rich("title", { b: () => "" })).type.toBe<readonly string[]>();
	});
});
