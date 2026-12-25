import { describe, expect, it } from "vitest";

import { createDateFormat, createTimeFormat } from "./date.ts";

const moment = Date.UTC(2026, 0, 5, 13, 30, 9);
const options = { timeZone: "UTC" };
/** Some Node versions put a narrow space before AM and PM. */
const plain = (value: string) => value.replaceAll(/\s/gu, " ");

describe(createDateFormat, () => {
	it.each([
		[undefined, "Jan 5, 2026"],
		["short", "1/5/26"],
		["medium", "Jan 5, 2026"],
		["long", "January 5, 2026"],
		["full", "Monday, January 5, 2026"],
	])("formats the style %s", (style, text) => {
		expect(createDateFormat("en", options)(moment, style)).toBe(text);
	});

	it("follows the locale", () => {
		expect(createDateFormat("fr", options)(moment, "long")).toBe(
			"5 janvier 2026",
		);
	});

	it("leaves the look of a style to the locale", () => {
		expect(createDateFormat("de", options)(moment, "medium")).toBe(
			"05.01.2026",
		);
		expect(createDateFormat("ja", options)(moment, "short")).toBe("2026/01/05");
	});

	it("takes a Date as well as a timestamp", () => {
		expect(createDateFormat("en", options)(new Date(moment))).toBe(
			"Jan 5, 2026",
		);
	});

	it("uses the time zone, also for your styles", () => {
		const format = createDateFormat("en", {
			timeZone: "Pacific/Auckland",
			styles: { day: { day: "numeric" } },
		});

		expect(format(moment, "day")).toBe("6");
	});

	it("lets a style choose its own time zone", () => {
		const format = createDateFormat("en", {
			timeZone: "Pacific/Auckland",
			styles: { utc: { day: "numeric", timeZone: "UTC" } },
		});

		expect(format(moment, "utc")).toBe("5");
	});

	it("refuses an unknown style", () => {
		expect(() => createDateFormat("en")(moment, "nope")).toThrow(
			"UNKNOWN_FORMAT: nope",
		);
	});
});

describe(createTimeFormat, () => {
	it.each([
		[undefined, "1:30:09 PM"],
		["short", "1:30 PM"],
		["medium", "1:30:09 PM"],
		["long", "1:30:09 PM UTC"],
		["full", "1:30:09 PM Coordinated Universal Time"],
	])("formats the style %s", (style, text) => {
		expect(plain(createTimeFormat("en", options)(moment, style))).toBe(text);
	});
});
