import { expect, it } from "tstyche";

import { defineConfig } from "../config/define-config.ts";
import type { Translate } from "../messages/translator/translator.types.ts";
import { createI18n } from "./state.wiring.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const en = { title: "", cart: { items: "" } };

it("types the keys by the default language, loaded or not", () => {
	type Expected = Translate<"title" | "cart.items">;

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
