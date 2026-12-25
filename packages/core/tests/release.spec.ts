import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

import { verifyRelease } from "../../../release.guard.mjs";
import {
	leavePlaceholder,
	preset,
	releaseRules,
} from "../../../release.rules.mjs";

const require = createRequire(import.meta.url);
const commitAnalyzer = require("@semantic-release/commit-analyzer") as {
	analyzeCommits: (config: unknown, context: unknown) => Promise<string | null>;
};

/** What the release would be for a single commit message, under the 0.x rules. */
function releaseFor(message: string): Promise<string | null> {
	return commitAnalyzer.analyzeCommits(
		{ preset, releaseRules },
		{
			cwd: process.cwd(),
			commits: [{ hash: "abc", message }],
			logger: { log: () => {} },
		},
	);
}

describe("0.x release rules", () => {
	it("bumps the patch for a feature, a fix, a perf change and a refactor", async () => {
		await expect(releaseFor("feat(core): add a thing")).resolves.toBe("patch");
		await expect(releaseFor("fix(core): repair a thing")).resolves.toBe(
			"patch",
		);
		await expect(releaseFor("perf(core): speed up a thing")).resolves.toBe(
			"patch",
		);
		await expect(releaseFor("refactor(core): tidy a thing")).resolves.toBe(
			"patch",
		);
	});

	it("bumps the minor, not the major, for a breaking change", async () => {
		await expect(
			releaseFor("feat(core)!: rename a thing\n\nBREAKING CHANGE: renamed"),
		).resolves.toBe("minor");
		await expect(releaseFor("fix(core)!: change a thing")).resolves.toBe(
			"minor",
		);
	});

	it("makes no release for docs, style, chore, ci, build and test", async () => {
		const types = ["docs", "style", "chore", "ci", "build", "test"];
		const releases = await Promise.all(
			types.map((type) => releaseFor(`${type}(core): something`)),
		);
		expect(releases).toStrictEqual(types.map(() => null));
	});
});

describe("first version", () => {
	it("is 0.1.0, because npm never updates from one 0.0.x to the next", () => {
		expect(leavePlaceholder("patch", "0.0.0")).toBe("minor");
	});

	it("does not change the releases after it", () => {
		expect(leavePlaceholder("patch", "0.1.0")).toBe("patch");
	});

	it("makes no release when nothing changed", () => {
		expect(leavePlaceholder(null, "0.0.0")).toBeNull();
	});
});

describe("0.x guard", () => {
	const last = { version: "0.1.0" };

	it("fails with no previous release, so 1.0.0 is not published", () => {
		expect(() =>
			verifyRelease({}, { lastRelease: {}, nextRelease: { version: "1.0.0" } }),
		).toThrow(/v0\.0\.0/u);
	});

	it("refuses a next version that leaves 0.x", () => {
		expect(() =>
			verifyRelease(
				{},
				{ lastRelease: last, nextRelease: { version: "1.0.0" } },
			),
		).toThrow(/stays in 0\.x/u);
	});

	it("accepts a next version in 0.x", () => {
		expect(() =>
			verifyRelease(
				{},
				{ lastRelease: last, nextRelease: { version: "0.2.0" } },
			),
		).not.toThrow();
	});
});
