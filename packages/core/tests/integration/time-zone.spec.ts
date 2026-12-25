import { describe, expect, it, vi } from "vitest";

import {
	createFormatter,
	createTranslator,
	defineConfig,
	type Settings,
} from "../../src/index.ts";

/** Still January 1 in New York, already January 2 in Tokyo. */
const moment = new Date("2026-01-01T23:30:00Z");
const messages = { en: { day: "On {day, date, short}" } };

/** `Intl` puts thin spaces around the dash. */
const plain = (text: string) => text.replaceAll(/\s/gu, " ");

function setup(settings: Partial<Settings> = {}) {
	const onError = vi.fn<NonNullable<Settings["onError"]>>();
	const config = defineConfig({
		locales: ["en"],
		defaultLocale: "en",
		timeZone: "America/New_York",
		onError,
		...settings,
	});
	return { config, onError };
}

describe("time zones", () => {
	it("uses the zone of the config when the reader has none", () => {
		const { config } = setup();
		const t = createTranslator({ config, locale: "en", messages });

		expect(
			createFormatter({ config, locale: "en" }).date(moment, "short"),
		).toBe("1/1/26");
		expect(t("day", { day: moment })).toBe("On 1/1/26");
	});

	it("uses the zone of each reader, whoever came before", () => {
		const { config } = setup();
		const dayIn = (timeZone?: string) => [
			createFormatter({ config, locale: "en", timeZone }).date(moment, "short"),
			createTranslator({ config, locale: "en", messages, timeZone })("day", {
				day: moment,
			}),
		];

		expect(dayIn("Asia/Tokyo")).toStrictEqual(["1/2/26", "On 1/2/26"]);
		expect(dayIn("America/New_York")).toStrictEqual(["1/1/26", "On 1/1/26"]);
		expect(dayIn("asia/tokyo")).toStrictEqual(["1/2/26", "On 1/2/26"]);
		expect(dayIn()).toStrictEqual(["1/1/26", "On 1/1/26"]);
	});

	it("reports a wrong zone of a reader, and uses the one of the config", () => {
		const { config, onError } = setup();
		const format = createFormatter({
			config,
			locale: "en",
			timeZone: "Nope/Zone",
		});

		expect(format.date(moment, "short")).toBe("1/1/26");
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ message: "INVALID_TIME_ZONE: Nope/Zone" }),
			{ key: undefined, locale: "en" },
		);
	});

	it("keeps the zone a style sets", () => {
		const { config } = setup({
			formats: { date: { utc: { dateStyle: "short", timeZone: "UTC" } } },
		});
		const format = createFormatter({
			config,
			locale: "en",
			timeZone: "Asia/Tokyo",
		});

		expect(format.date(moment, "utc")).toBe("1/1/26");
	});

	it("refuses a wrong zone in the config", () => {
		// @ts-expect-error only JavaScript can get this far
		expect(() => setup({ timeZone: "Nope/Zone" })).toThrow(
			expect.objectContaining({ code: "INVALID_TIME_ZONE" }),
		);
	});
});

describe("date ranges", () => {
	const start = Date.UTC(2026, 0, 5);
	const end = Date.UTC(2026, 0, 8);

	it("writes what both dates share only once", () => {
		const { config } = setup({ locales: ["en", "de"], timeZone: "UTC" });

		expect(
			plain(createFormatter({ config, locale: "en" }).dateRange(start, end)),
		).toBe("Jan 5 – 8, 2026");
		expect(
			plain(
				createFormatter({ config, locale: "de" }).dateRange(start, end, "long"),
			),
		).toBe("5.–8. Januar 2026");
	});

	it("writes one date when both are the same day for the reader", () => {
		const { config } = setup();
		const range = (timeZone: string) =>
			plain(
				createFormatter({ config, locale: "en", timeZone }).dateRange(
					moment,
					moment.getTime() + 60 * 60 * 1000,
				),
			);

		expect(range("America/New_York")).toBe("Jan 1, 2026");
		expect(range("UTC")).toBe("Jan 1 – 2, 2026");
	});

	it("uses the styles of the app, and joins the dates of a function", () => {
		const { config } = setup({
			timeZone: "UTC",
			formats: {
				date: {
					day: { month: "long", day: "numeric" },
					iso: (date) => new Date(date).toISOString().slice(0, 10),
				},
			},
		});
		const format = createFormatter({ config, locale: "en" });

		expect(plain(format.dateRange(start, end, "day"))).toBe("January 5 – 8");
		expect(format.dateRange(start, end, "iso")).toBe("2026-01-05 – 2026-01-08");
	});

	it("reports a wrong date, and shows both values", () => {
		const { config, onError } = setup();
		const format = createFormatter({ config, locale: "en" });

		expect(format.dateRange(start, Number.NaN)).toBe(`${start} – NaN`);
		expect(onError).toHaveBeenCalledOnce();
	});
});
