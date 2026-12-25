import { afterEach, describe, expect, it, vi } from "vitest";

import { createPluralSelect } from "./plural.ts";

describe(createPluralSelect, () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("follows the plural rules of the locale", () => {
		const select = createPluralSelect("ar");

		expect(
			[0, 1, 2, 3, 11, 100].map((value) => select(value, false)),
		).toStrictEqual(["zero", "one", "two", "few", "many", "other"]);
	});

	it("tells ordinals apart", () => {
		const select = createPluralSelect("en");

		expect([1, 2, 3, 4].map((value) => select(value, true))).toStrictEqual([
			"one",
			"two",
			"few",
			"other",
		]);
	});

	it.each([
		["plural rules", { NumberFormat: Intl.NumberFormat }],
		["Intl", undefined],
	])("gives other where the runtime has no %s", (_name, intl) => {
		vi.stubGlobal("Intl", intl);

		expect(createPluralSelect("en")(1, false)).toBe("other");
	});
});
