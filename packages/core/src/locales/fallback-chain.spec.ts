import { describe, expect, it } from "vitest";

import { fallbackChain } from "./fallback-chain.ts";
import type { CheckedLocales } from "./locales.types.ts";

const config: CheckedLocales = {
	locales: ["en", "es", "fr", "fr-CA", "ca", "zh", "zh-TW", "zh-HK"],
	defaultLocale: "en",
	fallback: { ca: ["es", "fr"], "zh-HK": ["zh-TW"], es: ["ca"] },
};

describe(fallbackChain, () => {
	it.each([
		["the default alone", "en", ["en"]],
		["the parent, then the default", "fr-CA", ["fr-CA", "fr", "en"]],
		["your list in its order", "ca", ["ca", "es", "fr", "en"]],
		["your list before the parent", "zh-HK", ["zh-HK", "zh-TW", "zh", "en"]],
		["the parent of a locale you do not have", "fr-BE", ["fr", "en"]],
		["the list of that parent too", "ca-ES", ["ca", "es", "fr", "en"]],
		["the nearest parent of a longer tag", "zh-TW-x-a", ["zh-TW", "zh", "en"]],
		["the default for an unknown locale", "de", ["en"]],
		["the default for an empty locale", "", ["en"]],
		["the default for a prototype name", "constructor", ["en"]],
	])("gives %s", (_case, locale, chain) => {
		expect(fallbackChain(config, locale)).toStrictEqual(chain);
	});

	it("does not follow the list of a fallback", () => {
		expect(fallbackChain(config, "es")).toStrictEqual(["es", "ca", "en"]);
	});

	it("lists a locale once", () => {
		const repeated: CheckedLocales = {
			locales: ["en", "fr", "fr-CA"],
			defaultLocale: "en",
			fallback: { "fr-CA": ["fr-CA", "en", "fr"] },
		};

		expect(fallbackChain(repeated, "fr-CA")).toStrictEqual([
			"fr-CA",
			"en",
			"fr",
		]);
	});
});
