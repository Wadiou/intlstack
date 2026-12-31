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
	const rows = readFileSync(
		new URL("upstream/numbers.tsv", import.meta.url),
		"utf-8",
	)
		.trimEnd()
		.split("\n")
		.slice(1)
		.map((row) => {
			const [locale = "", skeleton = "", value = "", expected] =
				row.split("\t");
			return { locale, skeleton, value: Number(value), expected };
		});

	it("includes every generated row", () => {
		expect(rows).toHaveLength(2864);
	});

	it.each([...new Set(rows.map((row) => row.locale))])(
		"formats %s",
		(locale) => {
			const samples = rows.filter((row) => row.locale === locale);
			const config = defineConfig({ locales: [locale], defaultLocale: locale });
			const messages = Object.fromEntries(
				samples.map(({ skeleton }, index) => [
					`case${index}`,
					`{n, number, ::${skeleton}}`,
				]),
			);
			const t = createTranslator<
				string,
				string,
				Record<string, Record<string, string>>
			>({ config, locale, messages: { [locale]: messages } });
			for (const [index, { skeleton, value, expected }] of samples.entries()) {
				expect(t(`case${index}`, { n: value }), `${skeleton} at ${value}`).toBe(
					expected,
				);
			}
		},
	);
});
