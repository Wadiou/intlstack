import { describe, expect, it } from "vitest";

import { findSizeProblems } from "./size.ts";

describe("size budget", () => {
	it("accepts a path at its limit", () => {
		expect(findSizeProblems({ ".": 100 }, { ".": 100 })).toStrictEqual([]);
	});

	it("reports a path over its limit", () => {
		expect(findSizeProblems({ ".": 101 }, { ".": 100 })).toStrictEqual([
			'"." is 101 B gzipped, 1 B over its limit of 100 B',
		]);
	});

	it("reports an exported path that has no limit", () => {
		expect(findSizeProblems({ "./messages": 1 }, {})).toStrictEqual([
			'"./messages" has no limit in size-budget.json',
		]);
	});
});
