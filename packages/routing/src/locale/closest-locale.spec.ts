import { describe, expect, it } from "vitest";

import { createClosestLocale } from "./closest-locale.ts";

const closestLocale = (locales: readonly string[], wanted: readonly string[]) =>
	createClosestLocale(locales)(wanted);

describe("the language of the app that suits a reader", () => {
	it.each([
		["the same one", ["fr"], ["en", "fr"], "fr"],
		["the same one, in other capitals", ["PT-br"], ["en", "pt-BR"], "pt-BR"],
		["the language without its country", ["fr-CA"], ["en", "fr"], "fr"],
		["the usual country of a language", ["pt"], ["pt-PT", "pt-BR"], "pt-BR"],
		[
			"another country, when it is all there is",
			["fr-CA"],
			["en", "fr-FR"],
			"fr-FR",
		],
		["no country before another country", ["fr-CA"], ["fr-FR", "fr"], "fr"],
		["no country, when none is asked for", ["fr"], ["fr-FR", "fr"], "fr"],
		["three letters", ["fil-PH"], ["en", "fil"], "fil"],
		["the new name of an old code", ["iw"], ["en", "he"], "he"],
	])("is %s", (_, wanted, locales, expected) => {
		expect(closestLocale(locales, wanted)).toBe(expected);
	});

	it.each([
		["zh-TW", "zh-Hant"],
		["zh-HK", "zh-Hant"],
		["zh-CN", "zh-Hans"],
		["zh", "zh-Hans"],
		["sr-Latn-RS", "sr-Latn"],
		["sr", "sr-Cyrl"],
	])("has the script that %s is read in: %s", (wanted, expected) => {
		const locales = ["en", "zh-Hans", "zh-Hant", "sr-Latn", "sr-Cyrl"];

		expect(closestLocale(locales, [wanted])).toBe(expected);
	});

	it("can have another script, when it is all there is", () => {
		expect(closestLocale(["en", "zh-Hans"], ["zh-TW", "en"])).toBe("zh-Hans");
	});

	it("is for the first language that the app has", () => {
		expect(closestLocale(["en", "fr"], ["de", "fr", "en"])).toBe("fr");
		expect(closestLocale(["en-US", "fr"], ["en-GB", "fr"])).toBe("en-US");
	});

	it("has the country the reader names next, before any other", () => {
		expect(
			closestLocale(["en-US", "en-GB"], ["en-AU", "en-GB", "en-US", "en"]),
		).toBe("en-GB");
	});

	it.each([[["de"]], [[]], [["*"]], [["not a language"]], [[""]]])(
		"is none for %j",
		(wanted) => {
			expect(closestLocale(["en", "fr"], wanted)).toBeUndefined();
		},
	);
});
