import { describe, expect, it, vi } from "vitest";

import { createNumberFormat } from "./number.ts";

describe(createNumberFormat, () => {
	it("follows the locale", () => {
		expect(createNumberFormat("en")(1234.5)).toBe("1,234.5");
		expect(createNumberFormat("de")(1234.5)).toBe("1.234,5");
	});

	it("takes a big integer", () => {
		expect(createNumberFormat("en")(12_345_678_901_234_567_890n)).toBe(
			"12,345,678,901,234,567,890",
		);
	});

	it.each([
		["integer", 2.6, "3"],
		["percent", 0.25, "25%"],
	])("has the ICU style %s", (style, value, text) => {
		expect(createNumberFormat("en")(value, style)).toBe(text);
	});

	it("uses your styles, as Intl options or as a function", () => {
		const format = createNumberFormat("en", {
			money: { style: "currency", currency: "EUR" },
			bytes: (value, { locale }) => `${value} B in ${locale}`,
		});

		expect(format(5, "money")).toBe("€5.00");
		expect(format(5, "bytes")).toBe("5 B in en");
	});

	it("lets your style replace an ICU one", () => {
		const format = createNumberFormat("en", { percent: () => "mine" });

		expect(format(1, "percent")).toBe("mine");
	});

	it.each(["nope", "constructor", "::currency/EUR"])(
		"refuses the unknown style %s",
		(style) => {
			expect(() => createNumberFormat("en")(1, style)).toThrow(
				`UNKNOWN_FORMAT: ${style}`,
			);
		},
	);

	it("builds each Intl format once, and only when it is used", () => {
		const build = vi.spyOn(Intl, "NumberFormat");
		const format = createNumberFormat("en");
		const before = build.mock.calls.length;
		format(1);
		format(2);
		format(3, "percent");
		format(4, "percent");
		const built = build.mock.calls.length - before;
		build.mockRestore();

		expect(before).toBe(0);
		expect(built).toBe(2);
	});
});
