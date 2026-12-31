// Adapted from https://github.com/messageformat/messageformat/blob/54caa72b6d6ece79e8e0d837dcbb7d703ad78877/mf1/packages/parser/src/parser.test.ts
// See messageformat.LICENSE. Exercise rendered values instead of upstream AST shapes.
import { describe, expect, it } from "vitest";

import { defineConfig, createTranslator } from "../../src/index.ts";

const config = defineConfig({ locales: ["en"], defaultLocale: "en" });

describe("MessageFormat 1 apostrophes and offsets", () => {
	it.each([
		["I see '{many}'", "I see {many}"],
		["I said '{''Wow!''}'", "I said {'Wow!'}"],
		["I don't know", "I don't know"],
		["I don''t know", "I don't know"],
		["A'a''a'A", "A'a'a'A"],
		["A'{a''a}'A", "A{a'a}A"],
		["A '#' A", "A '#' A"],
		["A '|' A", "A '|' A"],
	])("reads %s", (message, expected) => {
		const t = createTranslator({
			config,
			locale: "en",
			messages: { en: { message } },
		});
		expect(t("message")).toBe(expected);
	});

	it.each(["offset:4 ", "offset:4", "offset\n\t\r : \t\n\r4 "])(
		"applies %s before selecting and writing the count",
		(offset) => {
			const message = `{NUM, plural, ${offset}one{# remaining} other{# left}}`;
			const t = createTranslator({
				config,
				locale: "en",
				messages: { en: { message } },
			});
			expect(t("message", { NUM: 5 })).toBe("1 remaining");
			expect(t("message", { NUM: 7 })).toBe("3 left");
		},
	);
});
