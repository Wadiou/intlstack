import { describe, expect, it } from "vitest";

import { hasLocale } from "./has-locale.ts";

describe(hasLocale, () => {
	it("accepts a listed locale", () => {
		expect(hasLocale(["en", "fr-CA"], "fr-CA")).toBeTruthy();
	});

	it.each(["fr", "FR-CA", "", undefined, null, 1])("rejects %o", (value) => {
		expect(hasLocale(["en", "fr-CA"], value)).toBeFalsy();
	});
});
