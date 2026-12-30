// Run from the workspace root with Node 24 and a local FormatJS checkout.
// node tooling/scripts/formatjs.ts tmp/full/formatjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const commit = "9dc9ef38386ae8eca87d1d800b5aa75263b013c9";
const repository = "https://github.com/formatjs/formatjs";
const directory = "packages/core/tests/formatjs";
const [checkout = ""] = process.argv.slice(2);
if (!checkout) throw new Error("Provide the path to a FormatJS checkout");

/** Read committed files even if the checkout contains local modifications. */
function source(path: string): string {
	return execFileSync("git", ["-C", checkout, "show", `${commit}:${path}`], {
		encoding: "utf-8",
	});
}

const files: Record<string, string> = {};
/** Hash the exact bytes consumed by the tests. */
function save(name: string, contents: string): void {
	writeFileSync(`${directory}/upstream/${name}`, contents);
	files[name] = createHash("sha256").update(contents).digest("hex");
}

save("LICENSE.md", source("packages/icu-skeleton-parser/LICENSE.md"));
writeFileSync(
	`${directory}/lock.json`,
	`${JSON.stringify({ repository, commit, files }, null, "\t")}\n`,
);
