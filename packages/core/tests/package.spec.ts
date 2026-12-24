import { describe, expect, it } from "vitest";

import pkg from "../package.json" with { type: "json" };

describe("package", () => {
	it("exposes only the paths we planned", () => {
		expect(Object.keys(pkg.exports)).toStrictEqual([".", "./package.json"]);
	});

	it("has no runtime dependencies", () => {
		expect(pkg).not.toHaveProperty("dependencies");
		expect(pkg).not.toHaveProperty("peerDependencies");
	});
});
