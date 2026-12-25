import { afterEach, describe, expect, it, vi } from "vitest";

import { textDirection } from "./text-direction.ts";

const cases = [
	["ar", "rtl"],
	["ar-EG", "rtl"],
	["he", "rtl"],
	["fa-IR", "rtl"],
	["ur", "rtl"],
	["ckb", "rtl"],
	["AR", "rtl"],
	["en", "ltr"],
	["ku", "ltr"],
	["zh-Hant-TW", "ltr"],
	["ur-Latn", "ltr"],
	["ks-Deva", "ltr"],
	["pa-Arab", "rtl"],
	["arn", "ltr"],
	["not a locale", "ltr"],
	["", "ltr"],
] as const;

describe(textDirection, () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each(cases)("%s is %s", (locale, direction) => {
		expect(textDirection(locale)).toBe(direction);
	});

	it.each(cases)("%s is %s where Intl cannot tell", (locale, direction) => {
		vi.stubGlobal("Intl", {});

		expect(textDirection(locale)).toBe(direction);
	});

	it("knows the usual script of a language in a country", () => {
		expect(textDirection("pa-PK")).toBe("rtl");
	});
});
