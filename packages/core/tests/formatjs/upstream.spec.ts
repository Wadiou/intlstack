import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import lock from "./lock.json";

/** Upstream files are regenerated together, never patched to make a test pass. */
describe("FormatJS", () => {
	it("matches the reviewed FormatJS fixture hashes", () => {
		const directory = new URL("upstream/", import.meta.url);
		const hashes = Object.fromEntries(
			readdirSync(directory).map((name) => [
				name,
				createHash("sha256")
					.update(readFileSync(new URL(name, directory)))
					.digest("hex"),
			]),
		);
		expect(hashes).toStrictEqual(lock.files);
	});
});
