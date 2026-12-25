import { describe, expectTypeOf, it } from "vitest";

import { defineConfig } from "../config/define-config.ts";
import type { Formats } from "../formats/formats.types.ts";
import { createFormatter } from "./formatter.wiring.ts";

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

describe("types of the styles", () => {
	it("takes the built-in ones and those of the app", () => {
		type NumberName = Parameters<typeof format.number>[1];
		type DateName = Parameters<typeof format.date>[1];
		type TimeName = Parameters<typeof format.time>[1];
		type Icu = "short" | "medium" | "long" | "full";

		expectTypeOf<NumberName>().toEqualTypeOf<
			"integer" | "percent" | "money" | "bytes" | undefined
		>();
		expectTypeOf<DateName>().toEqualTypeOf<Icu | "monthOnly" | undefined>();
		expectTypeOf<TimeName>().toEqualTypeOf<Icu | undefined>();
		expectTypeOf<
			Parameters<typeof format.dateRange>[2]
		>().toEqualTypeOf<DateName>();
	});

	it("takes the names of Intl for lists and relative time", () => {
		type ListName = Parameters<typeof format.list>[1];
		type RelativeName = Parameters<typeof format.relativeTime>[2];

		expectTypeOf<ListName>().toEqualTypeOf<
			"conjunction" | "disjunction" | "unit" | "either" | undefined
		>();
		expectTypeOf<RelativeName>().toEqualTypeOf<
			"long" | "short" | "narrow" | undefined
		>();
	});

	it("needs to know what now is", () => {
		// @ts-expect-error a server and a browser would not agree on it
		format.relativeTime(0);
	});

	it("refuses any other name", () => {
		// @ts-expect-error a typo
		format.number(5, "mony");
		// @ts-expect-error a style for numbers
		format.date(5, "money");
	});

	it("knows only the built-in ones when the app has none", () => {
		const plain = createFormatter({
			config: defineConfig(locales),
			locale: "en",
		});

		plain.number(5, "percent");
		// @ts-expect-error the app has no styles
		plain.number(5, "money");
	});

	it("takes any name when the styles are not known in advance", () => {
		const formats: Formats = {};
		const loose = createFormatter({
			config: defineConfig({ ...locales, formats }),
			locale: "en",
		});

		loose.number(5, "anything");
	});
});

describe("types of the values", () => {
	it("refuses what it cannot write", () => {
		// @ts-expect-error a text is not a number
		format.number("5");
		// @ts-expect-error a text is not a date
		format.date("2026-01-05");
		// @ts-expect-error nothing would be written as today
		format.date(undefined);
	});
});
