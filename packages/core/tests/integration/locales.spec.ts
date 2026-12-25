import { describe, expect, it } from "vitest";

import { defineConfig, hasLocale, IntlstackError } from "../../src/index.ts";

describe("locales through the public API", () => {
	const config = defineConfig({
		locales: ["en", "fr", "fr-CA"],
		defaultLocale: "en",
	});

	it("recognises a locale of the app", () => {
		expect(hasLocale(config.locales, "fr-CA")).toBeTruthy();
	});

	it("reports a wrong config with an error the app can recognise", () => {
		expect(() =>
			defineConfig({ locales: ["en", "en"], defaultLocale: "en" }),
		).toThrow(IntlstackError);
	});
});
