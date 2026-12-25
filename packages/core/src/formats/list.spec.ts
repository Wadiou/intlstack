import { describe, expect, it } from "vitest";

import { createListFormat } from "./list.ts";

const items = ["a", "b", "c"];

describe(createListFormat, () => {
	it.each([
		["en", undefined, "a, b, and c"],
		["en", "disjunction", "a, b, or c"],
		["en", "unit", "a, b, c"],
		["fr", undefined, "a, b et c"],
	])("writes a list in %s, style %s", (locale, style, text) => {
		expect(createListFormat(locale)(items, style)).toBe(text);
	});

	it("writes short lists", () => {
		const format = createListFormat("en");

		expect(format([])).toBe("");
		expect(format(["a"])).toBe("a");
		expect(format(["a", "b"])).toBe("a and b");
	});

	it("uses the styles of the app", () => {
		const format = createListFormat("en", {
			brief: { type: "conjunction", style: "narrow" },
			lines: (given, { locale }) => `${locale}: ${given.join("/")}`,
		});

		expect(format(items, "brief")).toBe("a, b, c");
		expect(format(items, "lines")).toBe("en: a/b/c");
	});

	it("reports an unknown style", () => {
		expect(() => createListFormat("en")(items, "nope")).toThrow(
			"UNKNOWN_FORMAT: nope",
		);
	});
});
