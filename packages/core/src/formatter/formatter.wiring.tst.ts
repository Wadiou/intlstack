import { describe, expect, it } from "tstyche";

import { defineConfig } from "../config/define-config.ts";
import type { Formats } from "../formats/styles.types.ts";
import { createFormatter } from "./formatter.wiring.ts";

/** The names ICU has for dates and times. */
type Icu = "short" | "medium" | "long" | "full";

const locales = { locales: ["en", "fr"], defaultLocale: "en" } as const;
const format = createFormatter({
	config: defineConfig({
		...locales,
		formats: {
			number: {
				money: { style: "currency", currency: "EUR" },
				bytes: (value) => `${value} B`,
			},
			date: { monthOnly: { month: "long" } },
			list: { either: { type: "disjunction" } },
		},
	}),
	locale: "fr",
});

describe("the styles", () => {
	it("are the built-in ones and those of the app, for each kind", () => {
		expect<Parameters<typeof format.number>[1]>().type.toBe<
			"integer" | "percent" | "money" | "bytes" | undefined
		>();
		expect<Parameters<typeof format.date>[1]>().type.toBe<
			Icu | "monthOnly" | undefined
		>();
		expect<Parameters<typeof format.dateRange>[2]>().type.toBe<
			Icu | "monthOnly" | undefined
		>();
		expect<Parameters<typeof format.time>[1]>().type.toBe<Icu | undefined>();
		expect<Parameters<typeof format.list>[1]>().type.toBe<
			"conjunction" | "disjunction" | "unit" | "either" | undefined
		>();
		expect<Parameters<typeof format.relativeTime>[2]>().type.toBe<
			"long" | "short" | "narrow" | undefined
		>();
	});

	it("can have any name when they are not known in advance", () => {
		const formats: Formats = {};
		const loose = createFormatter({
			config: defineConfig({ ...locales, formats }),
			locale: "en",
		});

		expect(loose.number).type.toBeCallableWith(5, "anything");
	});
});
