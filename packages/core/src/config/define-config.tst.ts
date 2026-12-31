import { describe, expect, it } from "tstyche";

import type { Formats } from "../formats/styles.types.ts";
import type { Config } from "./config.types.ts";
import { defineConfig } from "./define-config.ts";

const locales = { locales: ["en", "fr"], defaultLocale: "en" } as const;

describe("the locales", () => {
	it("are kept as literals, like the default", () => {
		expect(
			defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
		).type.toBe<
			Config<
				"en" | "fr",
				"en",
				Formats<never, never, never, never, never, never>
			>
		>();
	});

	it("must look like one", () => {
		expect(defineConfig).type.not.toBeCallableWith({
			locales: ["en", "english"],
			defaultLocale: "en",
		});
	});

	it("include the default and those with a fallback", () => {
		expect(defineConfig).type.toBeCallableWith({
			locales: ["en", "ca"],
			defaultLocale: "en",
			fallback: { ca: ["en"] },
		});
		expect(defineConfig).type.not.toBeCallableWith({
			locales: ["en", "ca"],
			defaultLocale: "de",
		});
		expect(defineConfig).type.not.toBeCallableWith({
			locales: ["en", "ca"],
			defaultLocale: "en",
			fallback: { de: ["en"] },
		});
		expect(defineConfig).type.not.toBeCallableWith({
			locales: [],
			defaultLocale: "en",
		});
	});

	it("can be known only when the app runs", () => {
		const loaded: string[] = ["en"];

		expect(defineConfig).type.toBeCallableWith({
			locales: loaded,
			defaultLocale: "en",
		});
	});
});

describe("the styles", () => {
	it("are checked, so a price needs its currency", () => {
		expect(defineConfig).type.not.toBeCallableWith({
			...locales,
			formats: { number: { price: { style: "currency" } } },
		});
	});
});
