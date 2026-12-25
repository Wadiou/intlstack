import { describe, expect, expectTypeOf, it, vi } from "vitest";

import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Formats } from "../formats/formats.types.ts";
import type { Config } from "./config.types.ts";
import { defineConfig } from "./define-config.ts";

describe(defineConfig, () => {
	it("needs only the locales", () => {
		expect(
			defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
		).toMatchObject({
			locales: ["en", "fr"],
			defaultLocale: "en",
			fallback: {},
			formats: {},
			timeZone: undefined,
		});
	});

	it("keeps everything the app chooses", () => {
		const chosen = {
			formats: { number: { money: { style: "currency", currency: "EUR" } } },
			timeZone: "Europe/Paris",
			onError: vi.fn<() => void>(),
			onMissing: () => "?",
		} as const;

		expect(
			defineConfig({ locales: ["en"], defaultLocale: "en", ...chosen }),
		).toMatchObject(chosen);
	});

	it("shows the key and prints the problem unless the app decides", () => {
		const print = vi.spyOn(console, "error").mockReturnValue();
		const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
		const context = { key: "a.b", locale: "en" };
		const error = new IntlstackError("MISSING_MESSAGE", { detail: "a.b" });
		config.onError(error, context);
		const printed = print.mock.calls;
		print.mockRestore();

		expect(printed).toStrictEqual([[error]]);
		expect(config.onMissing({ ...context, error })).toBe("a.b");
	});

	it("does not fail to report where there is no console", () => {
		const { onError } = defineConfig({ locales: ["en"], defaultLocale: "en" });
		const report = () => {
			onError(new IntlstackError("MISSING_MESSAGE"), {
				key: "a",
				locale: "en",
			});
		};
		vi.stubGlobal("console", undefined);
		try {
			expect(report).not.toThrow();
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it("is not affected by later changes to its input", () => {
		const locales = ["en", "fr"];
		const chain = ["en"];
		const config = defineConfig({
			locales,
			defaultLocale: "en",
			fallback: { fr: chain },
		});
		locales.push("de");
		chain.push("de");

		expect(config.locales).toStrictEqual(["en", "fr"]);
		expect(config.fallback).toStrictEqual({ fr: ["en"] });
	});

	it("is frozen all the way down", () => {
		const config = defineConfig({
			locales: ["en", "fr"],
			defaultLocale: "en",
			fallback: { fr: ["en"] },
		});

		expect(
			[config, config.locales, config.fallback, config.fallback.fr].every(
				(part) => Object.isFrozen(part),
			),
		).toBeTruthy();
	});

	it.each([
		["NO_LOCALES", { locales: [], defaultLocale: "en" }],
		["INVALID_LOCALE", { locales: ["en", ""], defaultLocale: "en" }],
		["INVALID_LOCALE", { locales: ["en", " fr"], defaultLocale: "en" }],
		["DUPLICATE_LOCALE: en", { locales: ["en", "en"], defaultLocale: "en" }],
		["UNKNOWN_DEFAULT_LOCALE: de", { locales: ["en"], defaultLocale: "de" }],
		[
			"UNKNOWN_FALLBACK_LOCALE: de",
			{ locales: ["en"], defaultLocale: "en", fallback: { de: ["en"] } },
		],
		[
			"UNKNOWN_FALLBACK_LOCALE: de",
			{ locales: ["en"], defaultLocale: "en", fallback: { en: ["de"] } },
		],
	])("throws %s for %o", (message, input) => {
		expect(() => defineConfig(input)).toThrow(message);
	});
});

describe("defineConfig types", () => {
	it("keeps the locale names and the default as literals", () => {
		const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });

		expectTypeOf(config).toEqualTypeOf<
			Config<"en" | "fr", "en", Formats<never, never, never, never, never>>
		>();
	});

	it("rejects a default that is not a locale", () => {
		expect(() =>
			// @ts-expect-error "de" is not in `locales`
			defineConfig({ locales: ["en"], defaultLocale: "de" }),
		).toThrow("UNKNOWN_DEFAULT_LOCALE");
	});

	it("rejects a fallback for a locale that is not listed", () => {
		expect(() =>
			defineConfig({
				locales: ["en"],
				defaultLocale: "en",
				// @ts-expect-error "de" is not in `locales`
				fallback: { de: ["en"] },
			}),
		).toThrow("UNKNOWN_FALLBACK_LOCALE");
	});

	it("rejects an empty list of locales", () => {
		// @ts-expect-error there is no locale the default could be
		expect(() => defineConfig({ locales: [], defaultLocale: "en" })).toThrow(
			"NO_LOCALES",
		);
	});
});
