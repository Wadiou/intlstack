import { describe, expect, it, vi } from "vitest";

import { createFormatter, defineConfig, createTranslator } from "../index.ts";

const onError = vi.fn<() => void>();
const config = defineConfig({
	locales: ["en"],
	defaultLocale: "en",
	timeZone: "UTC",
	onError,
	formats: { number: { price: { style: "currency", currency: "USD" } } },
});
const format = createFormatter({ config, locale: "en" });
describe(createFormatter, () => {
	it("reuses parsed skeletons while honoring edits to caller options", () => {
		const local = defineConfig({
			locales: ["en"],
			defaultLocale: "en",
			timeZone: "UTC",
		});
		const t = createTranslator({
			config: local,
			locale: "en",
			messages: {
				en: {
					line: "{n, number, ::currency/USD .00} {d, date, ::yMMMd} {d, time, ::HHmm}",
				},
			},
		});
		const numbers = vi.spyOn(Intl, "NumberFormat");
		const dates = vi.spyOn(Intl, "DateTimeFormat");
		try {
			for (let n = 1; n <= 3; n += 1) t("line", { n, d: 0 });
			expect(numbers).toHaveBeenCalledOnce();
			expect(dates).toHaveBeenCalledTimes(2);
			const options = { minimumFractionDigits: 1 };
			expect(format.number(1, options)).toBe("1.0");
			options.minimumFractionDigits = 2;
			expect(format.number(1, options)).toBe("1.00");
		} finally {
			numbers.mockRestore();
			dates.mockRestore();
		}
	});

	it("reuses a single native formatter per preset for text, parts and ranges", () => {
		const local = createFormatter({
			config: defineConfig({ locales: ["en"], defaultLocale: "en" }),
			locale: "en",
		});
		const numbers = vi.spyOn(Intl, "NumberFormat");
		const dates = vi.spyOn(Intl, "DateTimeFormat");
		try {
			local.number(1, "percent");
			local.numberToParts(1, "percent");
			local.numberRange(1, 2, "percent");
			local.date(0, "short");
			local.dateToParts(0, "short");
			local.dateRange(0, 1, "short");
			expect(numbers).toHaveBeenCalledOnce();
			expect(dates).toHaveBeenCalledOnce();
		} finally {
			numbers.mockRestore();
			dates.mockRestore();
		}
	});

	it("splits named styles and reader dates into renderable parts", () => {
		const price = format.numberToParts(42, "price");
		expect(price.find((part) => part.type === "currency")?.value).toBe("$");
		expect(price.map((part) => part.value).join("")).toBe(
			format.number(42, "price"),
		);
		expect(
			format
				.dateToParts(0)
				.map((part) => part.value)
				.join(""),
		).toBe(format.date(0));
		expect(format.timeToParts(0, "short")).toStrictEqual(
			new Intl.DateTimeFormat("en", {
				timeZone: "UTC",
				timeStyle: "short",
			}).formatToParts(0),
		);
	});

	it("formats duration components", () => {
		expect(format.duration({ hours: 2, minutes: 5 }, { style: "long" })).toBe(
			"2 hours, 5 minutes",
		);
	});

	it("applies a skeleton scale exactly once and preserves integer precision", () => {
		const t = createTranslator({
			config,
			locale: "en",
			messages: {
				en: {
					percent: "{n, number, ::percent scale/0.01}",
					amount: "{n, number, ::scale/2 group-off}",
				},
			},
		});
		expect(t("percent", { n: 25 })).toBe("25%");
		expect(t("amount", { n: 9_007_199_254_740_993n })).toBe(
			"18014398509481986",
		);
	});

	it("compiles common number and date skeletons and rejects unknown fields", () => {
		const t = createTranslator({
			config,
			locale: "en",
			messages: {
				en: {
					price: "{n, number, ::currency/USD .00}",
					day: "{d, date, ::yMMMd}",
					time: "{d, time, ::HHmm}",
					bad: "{n, number, ::unknown}",
				},
			},
		});
		expect(t("price", { n: 4 })).toBe("$4.00");
		expect(t("day", { d: 0 })).toBe("Jan 1, 1970");
		expect(t("time", { d: 0 })).toBe("00:00");
		t("bad", { n: 1 });
		expect(onError).toHaveBeenCalledWith(
			expect.objectContaining({ code: "INVALID_MESSAGE" }),
			expect.anything(),
		);
	});
});

describe("numberRange", () => {
	it("uses native ranges for prices and preserves bigint endpoints", () => {
		const price = new Intl.NumberFormat("en", {
			style: "currency",
			currency: "USD",
			maximumFractionDigits: 0,
		});
		expect(
			format.numberRange(2, 10, "price", { maximumFractionDigits: 0 }),
		).toBe(price.formatRange(2, 10));
		const start = 9_007_199_254_740_993n;
		expect(format.numberRange(start, start + 2n)).toBe(
			new Intl.NumberFormat("en").formatRange(start, start + 2n),
		);
	});

	it("formats endpoints separately with custom styles or missing native support", () => {
		const custom = createFormatter({
			config: defineConfig({
				locales: ["en"],
				defaultLocale: "en",
				formats: { number: { bytes: (n) => `${String(n)} B` } },
			}),
			locale: "en",
		});
		expect(custom.numberRange(1, 3, "bytes")).toBe("1 B – 3 B");
		const method = Object.getOwnPropertyDescriptor(
			Intl.NumberFormat.prototype,
			"formatRange",
		);
		try {
			Reflect.deleteProperty(Intl.NumberFormat.prototype, "formatRange");
			expect(format.numberRange(0.1, 0.5, "percent")).toBe("10% – 50%");
		} finally {
			if (method)
				Object.defineProperty(
					Intl.NumberFormat.prototype,
					"formatRange",
					method,
				);
		}
	});
});

describe("list and relative time parts", () => {
	it("keeps list elements and locale punctuation", () => {
		const items = ["A", "B", "C"];
		expect(format.listToParts(items, "disjunction")).toStrictEqual(
			new Intl.ListFormat("en", { type: "disjunction" }).formatToParts(items),
		);
		expect(format.listToParts([])).toStrictEqual([]);
	});

	it("keeps units and the special wording for now", () => {
		const parts = format.relativeTimeToParts(0, 120_000, "short");
		expect(parts.find((part) => part.type === "integer")?.unit).toBe("minute");
		expect(parts.map((part) => part.value).join("")).toBe(
			format.relativeTime(0, 120_000, "short"),
		);
		expect(format.relativeTimeToParts(0, 0)).toStrictEqual([
			{ type: "literal", value: "now" },
		]);
	});

	it("returns a literal for custom text and for invalid options", () => {
		const custom = createFormatter({
			config: defineConfig({
				locales: ["en"],
				defaultLocale: "en",
				formats: { list: { slash: (items) => items.join("/") } },
			}),
			locale: "en",
		});
		expect(custom.listToParts(["A", "B"], "slash")).toStrictEqual([
			{ type: "literal", value: "A/B" },
		]);
		expect(
			format.listToParts(["A", "B"], { style: "bad" as "long" }),
		).toStrictEqual([{ type: "literal", value: "A, B" }]);
	});
});
