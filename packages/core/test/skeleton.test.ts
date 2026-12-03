import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const pkg = JSON.parse(
	readFileSync(new URL("../package.json", import.meta.url), "utf-8"),
) as { exports: Record<string, unknown> };

describe("package skeleton", () => {
	it("exposes only the core entry for now", () => {
		expect(Object.keys(pkg.exports)).toStrictEqual([".", "./package.json"]);
	});

	it("has a core source entry that imports", async () => {
		await expect(import("../src/index.ts")).resolves.toBeDefined();
	});
});
