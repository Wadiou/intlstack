import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";
import { describe, expect, it } from "vitest";

import manifest from "../package.json";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

/** Bundles an app that imports only some names, and gives its code. */
async function bundle(names: string): Promise<string> {
	const { outputFiles } = await build({
		bundle: true,
		format: "esm",
		minify: true,
		target: "es2020",
		stdin: {
			contents: `import { ${names} } from ${JSON.stringify(entry)}; console.log(${names});`,
			resolveDir: "/",
		},
		write: false,
	});
	return outputFiles.map((file) => file.text).join("");
}

describe("an app loads only what it uses", () => {
	it("ships the engine with no runtime or peer dependencies", () => {
		expect(manifest).not.toHaveProperty("dependencies");
		expect(manifest).not.toHaveProperty("peerDependencies");
	});

	it.each(["translateIn", "hasLocale"])(
		"keeps %s independent of the message and formatting engines",
		async (name) => {
			const code = await bundle(name);

			expect(code).not.toContain("Intl.");
			expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(256);
		},
	);

	it("leaves lists and relative time out of an app with only messages", async () => {
		const code = await bundle("createTranslator, defineConfig");

		expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(7168);
		expect(code).toContain("PluralRules");
		expect(code).not.toContain("ListFormat");
		expect(code).not.toContain("RelativeTimeFormat");
	});

	it("leaves messages out of an app with only a formatter", async () => {
		const code = await bundle("createFormatter, defineConfig");

		expect(gzipSync(code, { level: 9 }).length).toBeLessThanOrEqual(3200);
		expect(code).toContain("ListFormat");
		expect(code).not.toContain("PluralRules");
	});
});
