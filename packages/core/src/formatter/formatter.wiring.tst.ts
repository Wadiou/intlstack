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
			displayName: { country: { type: "region" } },
			list: { either: { type: "disjunction" } },
		},
	}),
	locale: "fr",
});

describe("the styles", () => {
	it("uses number styles for ranges", () => {
		expect<Parameters<typeof format.numberRange>[2]>().type.toBe<
			Parameters<typeof format.number>[1]
		>();
	});
	it("are the built-in ones and those of the app, for each kind", () => {
		expect<
			Extract<Parameters<typeof format.number>[1], string | undefined>
		>().type.toBe<"integer" | "percent" | "money" | "bytes" | undefined>();
		expect<
			Extract<Parameters<typeof format.date>[1], string | undefined>
		>().type.toBe<Icu | "monthOnly" | undefined>();
		expect<
			Extract<Parameters<typeof format.dateRange>[2], string | undefined>
		>().type.toBe<Icu | "monthOnly" | undefined>();
		expect<
			Extract<Parameters<typeof format.time>[1], string | undefined>
		>().type.toBe<Icu | undefined>();
		expect<
			Extract<Parameters<typeof format.list>[1], string | undefined>
		>().type.toBe<
			"conjunction" | "disjunction" | "unit" | "either" | undefined
		>();
		expect<
			Extract<Parameters<typeof format.relativeTime>[2], string | undefined>
		>().type.toBe<"long" | "short" | "narrow" | undefined>();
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

it("checks inline options and limits overrides to named presets", () => {
	expect(format.number).type.toBeCallableWith(2, {
		style: "currency",
		currency: "USD",
	});
	expect(format.number).type.not.toBeCallableWith(2, { style: "currency" });
	expect(format.number).type.toBeCallableWith(2, "money", { currency: "USD" });
	expect(format.number).type.not.toBeCallableWith(2, "missing", {
		currency: "USD",
	});
	expect(format.number).type.not.toBeCallableWith(
		2,
		{ style: "percent" },
		{ currency: "USD" },
	);
	expect(format.date).type.not.toBeCallableWith(0, {
		weekday: "narrow",
		dateStyle: "long",
	});
	expect(format.displayName).type.toBeCallableWith("US", "country");
	expect(format.displayName).type.toBeCallableWith("en", { type: "language" });
	expect(format.displayName).type.not.toBeCallableWith("en", "money");
	expect(format.displayName).type.not.toBeCallableWith("en", { style: "long" });
});
