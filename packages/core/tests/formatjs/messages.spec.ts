import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { createTranslator, defineConfig } from "../../src/index.ts";
import { parseMessage } from "../../src/messages/parsing/parse-message.ts";
import cases from "./upstream/messages.json";

describe("FormatJS message skeletons", () => {
	// Two upstream tokenization-only examples are invalid when the style is compiled.
	const invalid = cases.filter(
		({ error, name }) =>
			error ||
			name === "expect_number_arg_skeleton_empty_stem" ||
			name === "number_skeleton_many_tokens",
	);

	it.each(invalid)("rejects $name", ({ message }) => {
		expect(() => parseMessage(message)).toThrow(/INVALID_MESSAGE/u);
	});

	const valid = cases.filter((row) => !invalid.includes(row));

	it.each(valid.filter((row) => !row.options))(
		"compiles $name",
		({ message }) => {
			const [node] = parseMessage(message);
			if (!node) throw new Error("Missing argument");
			const styles =
				"cases" in node
					? node.cases.map(
							(branch) =>
								branch.nodes.find((part) => part.type === "number")?.style,
						)
					: ["style" in node ? node.style : undefined];
			expect(styles.length).toBeGreaterThan(0);
			expect(styles).toStrictEqual(styles.map(() => expect.any(Object)));
		},
	);

	it.each(
		valid.filter((row) => row.options && row.message.includes(", number,")),
	)("matches $name", ({ message, options }) => {
		expect(parseMessage(message)).toMatchObject([
			{ type: "number", style: options },
		]);
	});

	// FormatJS resolves j while parsing. Intlstack lets Intl pick the locale's hour cycle.
	it.each(
		valid.filter((row) => row.options && row.message.includes(", date,")),
	)("renders $name", ({ message, options, locale = "en" }) => {
		const [node] = parseMessage(message);
		if (node?.type !== "date" || typeof node.style !== "object")
			throw new Error("Expected date fields");
		const format = (style: Intl.DateTimeFormatOptions) =>
			new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...style }).format(
				new Date("2024-03-25T15:42:23Z"),
			);
		expect(format(node.style)).toBe(
			format(options as Intl.DateTimeFormatOptions),
		);
	});
});

describe("ICU4J 79.1 number formatting", () => {
	it("matches all upstream locale, skeleton and value combinations", () => {
		const rows = readFileSync(
			new URL("upstream/numbers.tsv", import.meta.url),
			"utf-8",
		)
			.trimEnd()
			.split("\n")
			.slice(1);
		expect(rows).toHaveLength(2864);
		const errors: string[] = [];
		for (const row of rows) {
			const [locale = "", skeleton = "", value = "", expected] =
				row.split("\t");
			const config = defineConfig({ locales: [locale], defaultLocale: locale });
			const t = createTranslator<
				string,
				string,
				Record<string, { value: string }>
			>({
				config,
				locale,
				messages: { [locale]: { value: `{n, number, ::${skeleton}}` } },
			});
			const actual = t("value", { n: Number(value) });
			if (actual !== expected) errors.push(`${row} received ${actual}`);
		}
		expect(errors).toStrictEqual([]);
	});
});
