import { describe, expect, it } from "vitest";

import { cookie } from "./cookie.ts";

const request = (header?: string) =>
	new Request("https://shop.test/", {
		headers: header === undefined ? {} : { cookie: header },
	});

describe("the language in a cookie", () => {
	it.each([
		["LOCALE=ar", "ar"],
		["theme=dark; LOCALE=ar; session=abc", "ar"],
		["LOCALE=ar;session=abc", "ar"],
		["LOCALE=pt%2DBR", "pt-BR"],
		["LOCALE=ar; LOCALE=en", "ar"],
	])("is read from %s", (header, value) => {
		expect(cookie().read(request(header))).toBe(value);
	});

	it.each([
		undefined,
		"",
		"theme=dark",
		"MY_LOCALE=ar",
		"LOCALES=ar",
		"LOCALE",
	])("is none for %j", (header) => {
		expect(cookie().read(request(header))).toBeUndefined();
	});

	it("does not fail when it is broken", () => {
		expect(cookie().read(request("LOCALE=%E0%A4%A"))).toBe("%E0%A4%A");
	});

	it("can have another name", () => {
		expect(cookie({ name: "lang" }).read(request("LOCALE=en; lang=ar"))).toBe(
			"ar",
		);
	});
});
