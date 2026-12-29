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
