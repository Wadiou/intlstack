import { describe, expect, expectTypeOf, it } from "vitest";

import { hasLocale } from "./has-locale.ts";

describe(hasLocale, () => {
	it("accepts a listed locale", () => {
		expect(hasLocale(["en", "fr-CA"], "fr-CA")).toBeTruthy();
	});

	it.each(["fr", "FR-CA", "", undefined, null, 1])("rejects %o", (value) => {
		expect(hasLocale(["en", "fr-CA"], value)).toBeFalsy();
	});

	it("narrows an unknown value to the locale names", () => {
		const value: unknown = "en";
		const known = hasLocale(["en", "fr"] as const, value) ? value : undefined;

		expectTypeOf(known).toEqualTypeOf<"en" | "fr" | undefined>();
	});
});
