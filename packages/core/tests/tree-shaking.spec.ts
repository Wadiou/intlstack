import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

/** Bundles an app that imports only some names, and gives its code. */
async function bundle(names: string): Promise<string> {
	const { outputFiles } = await build({
		bundle: true,
		format: "esm",
		stdin: {
			contents: `import { ${names} } from ${JSON.stringify(entry)}; console.log(${names});`,
			resolveDir: "/",
		},
		write: false,
	});
	return outputFiles.map((file) => file.text).join("");
}

describe("an app loads only what it uses", () => {
	it("leaves lists and relative time out of an app with only messages", async () => {
		const code = await bundle("createTranslator, defineConfig");

		expect(code).toContain("PluralRules");
		expect(code).not.toContain("unumf_");
		expect(code).not.toContain("ListFormat");
		expect(code).not.toContain("RelativeTimeFormat");
	});

	it("leaves messages out of an app with only a formatter", async () => {
		const code = await bundle("createFormatter, defineConfig");

		expect(code).toContain("ListFormat");
		expect(code).not.toContain("PluralRules");
	});
});
