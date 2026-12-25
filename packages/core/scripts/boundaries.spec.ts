import { describe, expect, it } from "vitest";

import { findViolations } from "./boundaries.ts";

function rules(source: string, file = "src/index.ts"): string[] {
	return findViolations(source, file).map((violation) => violation.rule);
}

describe("import boundaries", () => {
	it("accepts plain code", () => {
		expect(rules('import { a } from "./core/a.ts";')).toStrictEqual([]);
	});

	it.each(['import { readFile } from "node:fs";', 'import path from "path";'])(
		"rejects the Node built-in in %s",
		(source) => {
			expect(rules(source)).toStrictEqual(["no-node-builtins"]);
		},
	);

	it.each([
		'import { useState } from "react";',
		'export * from "@tanstack/react-router";',
		'const m = await import("next/navigation");',
		'import "lodash";',
	])("rejects the package in %s", (source) => {
		expect(rules(source)).toStrictEqual(["no-packages"]);
	});

	it("reads imports that span several lines, and reports where", () => {
		const source = 'const a = 1;\nimport {\n\treadFile,\n} from "node:fs";';
		expect(findViolations(source, "src/index.ts")).toMatchObject([
			{ rule: "no-node-builtins", line: 4 },
		]);
	});

	it.each(["const a = process.env.X;", "const a = Buffer.from('x');"])(
		"rejects the runtime global in %s",
		(source) => {
			expect(rules(source)).toStrictEqual(["no-runtime-globals"]);
		},
	);

	it("ignores words in comments", () => {
		expect(
			rules('// import x from "react"\n/* process.env */\nconst a = 1;'),
		).toStrictEqual([]);
	});
});

describe("folder direction", () => {
	it.each([
		["src/locales/config.ts", "../core/errors/error.ts"],
		["src/formats/number.ts", "../locales/config.ts"],
		["src/config/config.ts", "../formats/number.ts"],
		["src/formatter/formatter.ts", "../config/config.ts"],
		["src/messages/messages.ts", "../formatter/formatter.ts"],
		["src/messages/parsing/parser.ts", "../../config/config.ts"],
		["src/routing/path.ts", "../locales/config.ts"],
		["src/messages/parsing/parser.ts", "./reader.ts"],
		["src/index.ts", "./messages/index.ts"],
	])("lets %s import %s", (file, target) => {
		expect(rules(`import { a } from "${target}";`, file)).toStrictEqual([]);
	});

	it.each([
		["src/core/errors/error.ts", "../../locales/config.ts"],
		["src/locales/config.ts", "../formats/number.ts"],
		["src/formats/number.ts", "../config/config.ts"],
		["src/config/config.ts", "../messages/index.ts"],
		["src/formatter/formatter.ts", "../messages/index.ts"],
		["src/messages/index.ts", "../routing/index.ts"],
		["src/routing/index.ts", "../messages/index.ts"],
		["src/core/errors/error.ts", "../../index.ts"],
	])("stops %s from importing %s", (file, target) => {
		expect(rules(`import { a } from "${target}";`, file)).toStrictEqual([
			"folder-direction",
		]);
	});

	it.each(["src/shared/a.ts", "src/utils/a.ts", "src/helpers.ts"])(
		"rejects %s, which is not in a known folder",
		(file) => {
			expect(rules("const a = 1;", file)).toStrictEqual(["unknown-folder"]);
		},
	);
});
