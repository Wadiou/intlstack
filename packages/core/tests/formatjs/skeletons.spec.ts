import { describe, expect, it } from "vitest";

import { parseMessage } from "../../src/messages/parsing/parse-message.ts";
import {
	dateTimeSkeletonResults,
	numberSkeletonResults,
	invalidDates,
	invalidNumbers,
} from "./upstream/skeletons.ts";

function parse(type: "number" | "date", skeleton: string) {
	const [node] = parseMessage(`{x, ${type}, ::${skeleton}}`);
	if (node?.type !== type) throw new Error("Unexpected argument");
	return node.style;
}

// Unlike FormatJS, reject unknown tokens and incomplete compound units.
const malformed = new Set([
	"#",
	"###",
	"r",
	"s",
	"measure-unit/length-meter per-measure-unit",
	"measure-unit/length-meter per-measure-unit/duration-",
	"measure-unit/length- per-measure-unit/duration-second",
]);
describe("FormatJS skeletons", () => {
	it.each([...malformed])("rejects malformed %s", (skeleton) => {
		expect(() => parse("number", skeleton)).toThrow(/INVALID_MESSAGE/u);
	});

	it.each(
		Object.entries(numberSkeletonResults).filter(
			([stem]) => !malformed.has(stem),
		),
	)("number %s", (skeleton, options) => {
		expect(parse("number", skeleton)).toStrictEqual(options);
	});

	// An empty style is a message syntax error even though the standalone parser returns {}.
	it("rejects an empty date skeleton", () => {
		expect(() => parse("date", "")).toThrow(/INVALID_MESSAGE/u);
	});

	it.each(
		Object.entries(dateTimeSkeletonResults).filter(
			([pattern]) => pattern !== "",
		),
	)("date %s", (skeleton, options) => {
		expect(parse("date", skeleton)).toStrictEqual(options);
	});

	it.each(invalidDates)("rejects date %s", (skeleton) => {
		expect(() => parse("date", skeleton)).toThrow(/INVALID_MESSAGE/u);
	});

	it.each(invalidNumbers)("rejects number %s", (skeleton) => {
		expect(() => parse("number", skeleton)).toThrow(/INVALID_MESSAGE/u);
	});

	it("accepts all ECMA-402 rounding increments", () => {
		for (const roundingIncrement of [
			1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000,
		]) {
			expect(
				parse("number", `precision-increment/${roundingIncrement}`),
			).toStrictEqual({
				roundingIncrement,
				minimumFractionDigits: 0,
				maximumFractionDigits: 0,
			});
		}
	});

	it("parses precision consistently across calls", () => {
		for (let index = 0; index < 3; index += 1) {
			expect(parse("number", ".00 @@")).toStrictEqual({
				minimumFractionDigits: 2,
				maximumFractionDigits: 2,
				minimumSignificantDigits: 2,
				maximumSignificantDigits: 2,
			});
		}
	});
});
