import { describe, expect, it, vi } from "vitest";

import {
	createFormatter,
	createTranslator,
	defineConfig,
} from "../../src/index.ts";

const onError = vi.fn<() => void>();
const config = defineConfig({
	locales: ["en", "de", "fr"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
	formats: {
		number: {
			money: { style: "currency", currency: "EUR" },
			bytes: (value, { locale }) => `${value} B (${locale})`,
			// @ts-expect-error only JavaScript can forget the currency
			broken: { style: "currency" },
		},
		date: { monthOnly: { month: "long" } },
		list: { either: { type: "disjunction" } },
		relativeTime: { friendly: { numeric: "auto" } },
	},
	onError,
});
const instant = Date.UTC(2026, 0, 5, 23, 30);

describe(createFormatter, () => {
	const format = createFormatter({ config, locale: "en" });

	it("writes numbers, with built-in styles and those of the app", () => {
		expect(format.number(1234.5)).toBe("1,234.5");
		expect(format.number(0.25, "percent")).toBe("25%");
		expect(format.number(5, "money")).toBe("€5.00");
		expect(format.number(5, "bytes")).toBe("5 B (en)");
	});

	it("writes dates and times in the time zone of the app", () => {
		expect(format.date(instant, "long")).toBe("January 6, 2026");
		expect(format.date(new Date(instant), "monthOnly")).toBe("January");
		expect(format.time(instant, "short")).toMatch(/^12:30\sAM$/u);
	});

	it("writes lists", () => {
		expect(format.list(["Sam", "Ana"])).toBe("Sam and Ana");
		expect(format.list(["Sam", "Ana"], "either")).toBe("Sam or Ana");
	});

	it("writes how far a date is from another", () => {
		const now = new Date(instant);
		const day = 24 * 60 * 60 * 1000;

		expect(format.relativeTime(instant - 3 * day, now)).toBe("3 days ago");
		expect(format.relativeTime(instant + day, now, "friendly")).toBe(
			"tomorrow",
		);
	});

	it("shows something readable where Intl has no lists", () => {
		const own = defineConfig({
			locales: ["en"],
			defaultLocale: "en",
			onError,
		});
		vi.stubGlobal("Intl", {});
		const text = createFormatter({ config: own, locale: "en" }).list([
			"a",
			"b",
		]);
		vi.unstubAllGlobals();

		expect(text).toBe("a, b");
	});

	it.each([
		["de", "5,00 €"],
		["de-AT", "5,00 €"],
		["ja", "€5.00"],
	])(
		"follows the locale %s, or the closest one the app has",
		(locale, text) => {
			const money = createFormatter({ config, locale }).number(5, "money");

			expect(money.replaceAll("\u00A0", " ")).toBe(text);
		},
	);

	it("never throws, it shows the plain value and reports", () => {
		onError.mockClear();

		expect(format.number(5, "broken")).toBe("5");
		expect(format.date(new Date(Number.NaN))).toBe("Invalid Date");
		expect(onError).toHaveBeenCalledTimes(2);
		expect(onError).toHaveBeenCalledWith(
			expect.objectContaining({ code: "FORMAT_FAILED" }),
			{ key: undefined, locale: "en" },
		);
	});

	it("shares what it builds with the messages of the same config", () => {
		const own = defineConfig({ locales: ["en"], defaultLocale: "en" });
		const build = vi.spyOn(Intl, "NumberFormat");
		createFormatter({ config: own, locale: "en" }).number(1);
		createFormatter({ config: own, locale: "en" }).number(2);
		createTranslator({
			config: own,
			locale: "en",
			messages: { en: { n: "{n, number}" } },
		})("n", { n: 3 });
		const built = build.mock.calls.length;
		build.mockRestore();

		expect(built).toBe(1);
	});
});
