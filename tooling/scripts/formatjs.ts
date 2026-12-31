// Run from the workspace root with Node 24 and a local FormatJS checkout.
// node tooling/scripts/formatjs.ts tmp/full/formatjs /path/to/icu4j-79.1.jar
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import paths from "node:path";

const commit = "9dc9ef38386ae8eca87d1d800b5aa75263b013c9";
const repository = "https://github.com/formatjs/formatjs";
const directory = "packages/core/tests/formatjs";
const [checkout = "", jar = ""] = process.argv.slice(2);
if (!checkout || !jar)
	throw new Error("Provide the path to a FormatJS checkout and ICU4J 79.1 jar");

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
// Copy only the literal test tables. The assertions run through Intlstack's message reader.
const suite = source("packages/icu-skeleton-parser/tests/index.test.ts");
const tables = suite.match(
	/^const (?:dateTime|number)SkeletonResults = \{[\s\S]*?^\}/gmu,
);
const invalid = Array.from(
	suite.matchAll(/test\.each\((?<cases>\[[\s\S]*?\])\)/gu),
	(match) => match.groups?.cases,
);
if (tables?.length !== 2 || invalid.length !== 2)
	throw new Error("Review the upstream skeleton test structure");
save(
	"skeletons.ts",
	[
		"// Generated from FormatJS tests/index.test.ts. See LICENSE.md.",
		...tables.map((table) => `export ${table}`),
		`export const invalidDates = ${invalid[0]}`,
		`export const invalidNumbers = ${invalid[1]}`,
		"",
	].join("\n"),
);
// Project the message snapshots onto the fields shared by both parsers.
const path = "packages/icu-messageformat-parser/integration-tests/test_cases";
const names = execFileSync(
	"git",
	["-C", checkout, "ls-tree", "--name-only", `${commit}:${path}`],
	{ encoding: "utf-8" },
)
	.split("\n")
	.filter((name) => name.includes("skeleton") && name.endsWith(".txt"));
const messages = names.map((file) => {
	const [message, settings = "", snapshot = ""] = source(
		`${path}/${file}`,
	).split("\n---\n");
	const { locale, shouldParseSkeletons } = JSON.parse(settings);
	const { val, err } = JSON.parse(snapshot);
	return {
		name: file.slice(0, -4),
		message,
		locale,
		error: Boolean(err),
		options: shouldParseSkeletons ? val?.[0]?.style?.parsedOptions : undefined,
	};
});
save("messages.json", `${JSON.stringify(messages, null, "\t")}\n`);

// Match the archive hash in FormatJS MODULE.bazel before running the generator.
const icu4j =
	"28b292e60d0d00c496bae88a15b2615f89f781be13670aeac9dc90f189570e07";
if (createHash("sha256").update(readFileSync(jar)).digest("hex") !== icu4j)
	throw new Error("Expected ICU4J 79.1");
const scratch = mkdtempSync(paths.join(tmpdir(), "intlstack-icu-"));
try {
	const oracle = paths.join(scratch, "NumberSkeletonOracle.java");
	const output = paths.join(scratch, "numbers.tsv");
	writeFileSync(
		oracle,
		source("conformance-tests/icu4j/NumberSkeletonOracle.java"),
	);
	execFileSync("java", ["-cp", jar, oracle, output]);
	save("numbers.tsv", readFileSync(output, "utf-8"));
} finally {
	rmSync(scratch, { recursive: true, force: true });
}
writeFileSync(
	`${directory}/lock.json`,
	`${JSON.stringify({ repository, commit, files }, null, "\t")}\n`,
);
