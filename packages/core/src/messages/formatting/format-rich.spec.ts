import { describe, expect, it } from "vitest";

import type { MessageNode } from "../parsing/parsing.types.ts";
import { formatRich } from "./format-rich.ts";
import type { MessageFormats, RichValues } from "./formatting.types.ts";

/** Stands for what a framework would make, such as an element. */
type Element = { readonly tag: string; readonly children: readonly unknown[] };

const element =
	(tag: string) =>
	(children: readonly (string | Element)[]): Element => ({ tag, children });
const formats: MessageFormats = {
	number: String,
	date: String,
	time: String,
	plural: () => "other",
};
const format = (
	nodes: readonly MessageNode[],
	values: RichValues<Element> = {},
) => formatRich(nodes, values, formats);
const text = (value: string): MessageNode => ({ type: "text", value });

describe(formatRich, () => {
	it("gives one text when there are no tags", () => {
		expect(
			format([text("Hi "), { type: "value", name: "name" }], { name: "Sam" }),
		).toStrictEqual(["Hi Sam"]);
	});

	it("gives nothing for an empty message", () => {
		expect(format([])).toStrictEqual([]);
	});

	it("lets the app make each tag, from the inside out", () => {
		const nodes: MessageNode[] = [
			text("Read "),
			{
				type: "tag",
				name: "a",
				nodes: [
					text("the "),
					{ type: "tag", name: "b", nodes: [text("terms")] },
				],
			},
			text("."),
		];

		expect(format(nodes, { a: element("a"), b: element("b") })).toStrictEqual([
			"Read ",
			{ tag: "a", children: ["the ", { tag: "b", children: ["terms"] }] },
			".",
		]);
	});

	it("finds tags inside the chosen case, with the count of the plural", () => {
		const nodes: MessageNode[] = [
			{
				type: "plural",
				name: "n",
				ordinal: false,
				offset: 1,
				cases: [
					{
						key: "other",
						nodes: [
							{ type: "tag", name: "b", nodes: [{ type: "count" }] },
							text(" left"),
						],
					},
				],
			},
		];

		expect(format(nodes, { n: 5, b: element("b") })).toStrictEqual([
			{ tag: "b", children: ["4"] },
			" left",
		]);
	});

	it.each<RichValues<Element>>([{}, { b: "text" }])(
		"reports a tag with no function in %o",
		(values) => {
			expect(() =>
				format([{ type: "tag", name: "b", nodes: [] }], values),
			).toThrow("MISSING_VALUE: b");
		},
	);
});
