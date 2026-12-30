// Adapted from https://github.com/amannn/next-intl/blob/c77af0fe980178c3a6644662b078b30b8532886a/packages/use-intl/src/react/useTranslations.test.tsx
// See next-intl.LICENSE. These cases cover the translation behavior shared by React and core.
import { describe, expect, it } from "vitest";

import { defineConfig, createTranslator } from "../../src/index.ts";

const config = defineConfig({
	locales: ["en", "lv"],
	defaultLocale: "en",
	timeZone: "Asia/Kolkata",
});
describe("next-intl translations", () => {
	it.each([
		["Hello {name}", { name: "Jane" }, "Hello Jane"],
		["Hello '{name}'", {}, "Hello {name}"],
		["Hello 'name'", {}, "Hello 'name'"],
		["{value, number, percent}", { value: 0.312 }, "31%"],
		["{price, number, ::currency/EUR}", { price: 123_394.1243 }, "€123,394.12"],
		["{value, number, ::.#}", { value: 123_394.1243 }, "123,394.1"],
		[
			"{now, date, ::yyyyMdHm}",
			{ now: new Date("2024-01-01T00:00:00.000+05:30") },
			"1/1/2024, 00:00",
		],
		[
			"You have {numMessages, plural, =0 {no messages} =1 {one message} other {# messages}}.",
			{ numMessages: 1 },
			"You have one message.",
		],
		[
			"{gender, select, male {He is} female {She is} other {They are}} online.",
			{ gender: "female" },
			"She is online.",
		],
		[
			"It's my cat's {year, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} birthday!",
			{ year: 21 },
			"It's my cat's 21st birthday!",
		],
	] as const)("renders %s", (message, values, expected) => {
		const t = createTranslator({
			config,
			locale: "en",
			messages: { en: { message: message as string } },
		});
		expect(t("message", values)).toBe(expected);
	});

	it("uses the Latvian zero category", () => {
		const message =
			"Jums ir {count, plural, zero {vēl nav sekotāju} one {viens sekotājs} other {# sekotāji}}.";
		const t = createTranslator({
			config,
			locale: "lv",
			messages: { en: { message }, lv: { message } },
		});
		expect(t("message", { count: 0 })).toBe("Jums ir vēl nav sekotāju.");
	});
});
