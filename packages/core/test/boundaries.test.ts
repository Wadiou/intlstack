import { describe, expect, it } from "vitest";

import { findViolations } from "../scripts/boundaries.ts";

function rules(source: string, file = "src/index.ts"): string[] {
	return findViolations(source, file).map((v) => v.rule);
}

describe("import boundaries", () => {
	it("accepts plain code", () => {
		expect(
			rules('import { a } from "./a.ts";\nexport const b = a;'),
		).toStrictEqual([]);
	});

	it("rejects Node built-ins, with and without the prefix", () => {
		expect(rules('import { readFile } from "node:fs";')).toStrictEqual([
			"no-node-builtins",
		]);
		expect(rules('import path from "path";')).toStrictEqual([
			"no-node-builtins",
		]);
	});

	it("rejects framework and tooling packages", () => {
		expect(rules('import { useState } from "react";')).toStrictEqual([
			"no-framework-imports",
		]);
		expect(rules('export * from "@tanstack/react-router";')).toStrictEqual([
			"no-framework-imports",
		]);
		expect(rules('const m = await import("next/navigation");')).toStrictEqual([
			"no-framework-imports",
		]);
	});

	it("keeps messages and routing apart, and shared below both", () => {
		expect(
			rules('import "../routing/a.ts";', "src/messages/b.ts"),
		).toStrictEqual(["no-cross-folder"]);
		expect(
			rules('import "../messages/a.ts";', "src/shared/b.ts"),
		).toStrictEqual(["no-cross-folder"]);
		expect(rules('import "../shared/a.ts";', "src/routing/b.ts")).toStrictEqual(
			[],
		);
	});

	it("rejects runtime-specific globals", () => {
		expect(rules("const a = process.env.X;")).toStrictEqual([
			"no-runtime-globals",
		]);
		expect(rules("const a = Buffer.from('x');")).toStrictEqual([
			"no-runtime-globals",
		]);
	});

	it("ignores words in comments", () => {
		expect(
			rules('// import x from "react"\n/* process.env */\nexport const a = 1;'),
		).toStrictEqual([]);
	});

	it("reports the line of the violation", () => {
		const [violation] = findViolations(
			'export const a = 1;\nimport "node:os";',
			"src/f.ts",
		);
		expect(violation?.line).toBe(2);
	});
});
