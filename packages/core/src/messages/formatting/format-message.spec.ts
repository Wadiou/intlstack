import { describe, expect, it } from "vitest";

import type { MessageNode } from "../parsing/parsing.types.ts";
import { formatMessage } from "./format-message.ts";
import type { MessageFormats, Values } from "./formatting.types.ts";

/** Fakes that show what they were asked for, so these specs do not depend on `Intl`. */
const formats: MessageFormats = {
	number: (value, style = "plain") => `number(${value},${style})`,
	date: (value, style = "plain") => `date(${Number(value)},${style})`,
	time: (value, style = "plain") => `time(${Number(value)},${style})`,
	plural: (value, ordinal) => {
		if (ordinal) return "two";
		return value === 1 ? "one" : "other";
	},
};
const format = (nodes: readonly MessageNode[], values: Values = {}) =>
	formatMessage(nodes, values, formats);

const text = (value: string): MessageNode => ({ type: "text", value });
const count: MessageNode = { type: "count" };

describe("text and values", () => {
	it("writes nothing for an empty message", () => {
		expect(format([])).toBe("");
	});

	it.each([
		["a string", "Sam", "Hi Sam"],
		["an empty string", "", "Hi "],
		["zero", 0, "Hi 0"],
		["false", false, "Hi false"],
		["a date, as a date", new Date(5), "Hi date(5,plain)"],
	])("writes %s", (_case, name, expected) => {
		expect(
			format([text("Hi "), { type: "value", name: "name" }], { name }),
		).toBe(expected);
	});
});

describe("number, date and time", () => {
	it("passes the value and the style to the format", () => {
		expect(
			format([{ type: "number", name: "n", style: "money" }], { n: 5 }),
		).toBe("number(5,money)");
		expect(format([{ type: "date", name: "d" }], { d: new Date(7) })).toBe(
			"date(7,plain)",
		);
		expect(
			format([{ type: "time", name: "d", style: "short" }], { d: 7 }),
		).toBe("time(7,short)");
	});
});

describe("select", () => {
	const node: MessageNode = {
		type: "select",
		name: "role",
		cases: [
			{ key: "admin", nodes: [text("A")] },
			{ key: "true", nodes: [text("T")] },
			{ key: "other", nodes: [text("O")] },
		],
	};

	it.each([
		["admin", "A"],
		["guest", "O"],
		["constructor", "O"],
		[true, "T"],
	])("chooses for %s", (role, expected) => {
		expect(format([node], { role })).toBe(expected);
	});
});

const plural = (offset = 0, ordinal = false): MessageNode => ({
	type: "plural",
	name: "n",
	ordinal,
	offset,
	cases: [
		{ key: "=0", nodes: [text("none")] },
		{ key: "one", nodes: [count, text(" one")] },
		{ key: "two", nodes: [count, text("nd")] },
		{ key: "other", nodes: [count, text(" many")] },
	],
});

describe("plural", () => {
	it("prefers the exact number over the category", () => {
		expect(format([plural()], { n: 0 })).toBe("none");
	});

	it.each([
		[1, "number(1,plain) one"],
		[5, "number(5,plain) many"],
	])("chooses the category of %i", (n, expected) => {
		expect(format([plural()], { n })).toBe(expected);
	});

	it("takes the offset off for the category and #, not for exact numbers", () => {
		expect(format([plural(1)], { n: 2 })).toBe("number(1,plain) one");
		expect(format([plural(1)], { n: 0 })).toBe("none");
	});

	it("refuses to select a category from a rounded bigint", () => {
		expect(() => format([plural()], { n: 9_007_199_254_740_993n })).toThrow(
			"INVALID_VALUE",
		);
		expect(format([plural(1)], { n: 2n })).toBe("number(1,plain) one");
	});

	it("asks for the ordinal category", () => {
		expect(format([plural(0, true)], { n: 22 })).toBe("number(22,plain)nd");
	});

	it("uses other when the message lacks the category", () => {
		const node: MessageNode = {
			type: "plural",
			name: "n",
			ordinal: false,
			offset: 0,
			cases: [{ key: "other", nodes: [count] }],
		};

		expect(format([node], { n: 1 })).toBe("number(1,plain)");
	});

	it("gives # the number of the closest plural", () => {
		const inner: MessageNode = {
			type: "plural",
			name: "m",
			ordinal: false,
			offset: 0,
			cases: [{ key: "other", nodes: [count] }],
		};
		const outer: MessageNode = {
			type: "plural",
			name: "n",
			ordinal: false,
			offset: 0,
			cases: [{ key: "other", nodes: [count, inner, count] }],
		};

		expect(format([outer], { n: 5, m: 7 })).toBe(
			"number(5,plain)number(7,plain)number(5,plain)",
		);
	});
});

describe("mistakes", () => {
	it.each(["name", "constructor", "toString"])(
		"reports %s when missing",
		(name) => {
			expect(() => format([{ type: "value", name }])).toThrow(
				`MISSING_VALUE: ${name}`,
			);
		},
	);

	it.each<[MessageNode["type"], MessageNode, Values]>([
		["number", { type: "number", name: "x" }, { x: "5" }],
		["date", { type: "date", name: "x" }, { x: "2026-01-05" }],
		["time", { type: "time", name: "x" }, { x: true }],
		[
			"plural",
			{ type: "plural", name: "x", ordinal: false, offset: 0, cases: [] },
			{ x: "5" },
		],
	])("reports a wrong type for %s", (_type, node, values) => {
		expect(() => format([node], values)).toThrow("INVALID_VALUE: x");
	});
});
