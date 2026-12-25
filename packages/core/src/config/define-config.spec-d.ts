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
