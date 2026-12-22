import { describe, expect, it } from "vitest";

import {
	fallbackChain,
	hasLocale,
	type LocaleSettings,
} from "../src/shared/locale.ts";

const settings: LocaleSettings = {
	locales: ["en", "fr", "fr-CA", "fr-FR", "ar"],
	defaultLocale: "en",
	fallback: { "fr-CA": ["fr-FR"] },
};

describe(hasLocale, () => {
	it("matches exactly and case-sensitively", () => {
		expect(hasLocale(settings.locales, "fr-CA")).toBeTruthy();
		expect(hasLocale(settings.locales, "fr-ca")).toBeFalsy();
		expect(hasLocale(settings.locales, null)).toBeFalsy();
	});
});

describe(fallbackChain, () => {
	it("tries explicit fallbacks, then parents, then the default", () => {
		expect(fallbackChain(settings, "fr-CA")).toStrictEqual([
			"fr-CA",
			"fr-FR",
			"fr",
			"en",
		]);
	});

	it("lists the default locale once", () => {
		expect(fallbackChain(settings, "en")).toStrictEqual(["en"]);
	});

	it("returns only configured locales for an unknown one", () => {
		expect(fallbackChain(settings, "fr-BE")).toStrictEqual(["fr", "en"]);
		expect(fallbackChain(settings, "de")).toStrictEqual(["en"]);
		expect(fallbackChain(settings, "")).toStrictEqual(["en"]);
	});

	it("reads nothing from the object prototype", () => {
		expect(fallbackChain(settings, "constructor")).toStrictEqual(["en"]);
		expect(fallbackChain(settings, "__proto__")).toStrictEqual(["en"]);
	});

	it("follows fallbacks of fallbacks and stops on a cycle", () => {
		const looped: LocaleSettings = {
			locales: ["en", "a", "b", "c"],
			defaultLocale: "en",
			fallback: { a: ["a", "b"], b: ["c"], c: ["a"] },
		};
		expect(fallbackChain(looped, "a")).toStrictEqual(["a", "b", "c", "en"]);
	});
});
