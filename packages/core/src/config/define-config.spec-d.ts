import { describe, expectTypeOf, it } from "vitest";

import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import { defineConfig } from "./define-config.ts";

const locales = { locales: ["en", "fr"], defaultLocale: "en" } as const;

describe("types of the functions of an app", () => {
	it("tells a style its value and the locale", () => {
		defineConfig({
			...locales,
			formats: {
				number: {
					bytes: (value, context) => {
						expectTypeOf(value).toEqualTypeOf<number | bigint>();
						expectTypeOf(context.locale).toEqualTypeOf<string>();
						return "";
					},
				},
				date: {
					week: (value) => {
						expectTypeOf(value).toEqualTypeOf<Date | number>();
						return "";
					},
				},
			},
		});
	});

	it("refuses a style that is not one", () => {
		// @ts-expect-error a style function gives a text
		defineConfig({ ...locales, formats: { number: { bad: () => 1 } } });
		defineConfig({
			...locales,
			// @ts-expect-error `Intl` has no such option
			formats: { number: { bad: { colour: "red" } } },
		});
	});

	it("tells onError and onMissing what happened", () => {
		defineConfig({
			...locales,
			onError: (error, context) => {
				expectTypeOf(error).toEqualTypeOf<IntlstackError>();
				expectTypeOf(context.key).toEqualTypeOf<string | undefined>();
				expectTypeOf(context.locale).toEqualTypeOf<string>();
			},
			onMissing: ({ key, locale, error }) => {
				expectTypeOf(key).toEqualTypeOf<string>();
				expectTypeOf(locale).toEqualTypeOf<string>();
				expectTypeOf(error).toEqualTypeOf<IntlstackError>();
				return key;
			},
		});
	});

	it("needs a text from onMissing", () => {
		// @ts-expect-error there must be something to show
		defineConfig({ ...locales, onMissing: () => {} });
	});
});

/** Formats with one style for numbers. */
const number = <const S>(style: S) => ({ number: { style } });

describe("names in the settings", () => {
	it("knows the time zones", () => {
		defineConfig({ ...locales, timeZone: "Europe/Paris" });
		defineConfig({ ...locales, timeZone: "Asia/Kolkata" });
		defineConfig({ ...locales, timeZone: "UTC" });
		// @ts-expect-error a typo
		defineConfig({ ...locales, timeZone: "Europe/Pariss" });
	});

	it("knows the currencies and units", () => {
		defineConfig({
			...locales,
			formats: {
				number: {
					price: { style: "currency", currency: "EUR" },
					distance: { style: "unit", unit: "kilometer" },
					speed: { style: "unit", unit: "kilometer-per-hour" },
				},
			},
		});
		defineConfig({
			...locales,
			// @ts-expect-error a currency has three letters
			formats: number({ style: "currency", currency: "EURO" }),
		});
		defineConfig({
			...locales,
			// @ts-expect-error a typo
			formats: number({ style: "unit", unit: "kilometr" }),
		});
	});

	it("needs the currency and the unit", () => {
		// @ts-expect-error which currency?
		defineConfig({ ...locales, formats: number({ style: "currency" }) });
		// @ts-expect-error which unit?
		defineConfig({ ...locales, formats: number({ style: "unit" }) });
	});

	it("knows the digits and calendars", () => {
		defineConfig({
			...locales,
			formats: {
				number: { latin: { numberingSystem: "latn" } },
				date: { hijri: { dateStyle: "long", calendar: "islamic-umalqura" } },
			},
		});
		defineConfig({
			...locales,
			// @ts-expect-error `Intl` ignores a wrong one without a word
			formats: number({ numberingSystem: "latin" }),
		});
		defineConfig({
			...locales,
			// @ts-expect-error the name is gregory
			formats: { date: { bad: { calendar: "gregorian" } } },
		});
	});

	it("refuses a date style with a part of a date, which Intl cannot write", () => {
		defineConfig({
			...locales,
			formats: { date: { good: { dateStyle: "long", timeStyle: "short" } } },
		});
		defineConfig({
			...locales,
			// @ts-expect-error one or the other
			formats: { date: { bad: { dateStyle: "long", hour: "numeric" } } },
		});
	});

	it("refuses what is not a locale", () => {
		defineConfig({
			locales: ["en", "fil", "pt-BR", "zh-Hant-HK", "en-XA"],
			defaultLocale: "en",
		});
		// @ts-expect-error a language has two or three letters
		defineConfig({ locales: ["en", "english"], defaultLocale: "en" });
		// @ts-expect-error a dash, not an underscore
		defineConfig({ locales: ["en", "en_US"], defaultLocale: "en" });
	});

	it("takes locales that are only known when the app runs", () => {
		const loaded: string[] = ["en"];

		defineConfig({ locales: loaded, defaultLocale: "en" });
	});
});
