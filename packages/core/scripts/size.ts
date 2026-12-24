import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";

import pkg from "../package.json" with { type: "json" };
import budget from "../size-budget.json" with { type: "json" };

type Sizes = Readonly<Record<string, number>>;

/** Compares the gzipped size of every exported path with its limit. */
export function findSizeProblems(sizes: Sizes, limits: Sizes): string[] {
	return Object.entries(sizes).flatMap(([name, size]) => {
		const limit = limits[name];
		if (limit === undefined) {
			return [`"${name}" has no limit in size-budget.json`];
		}
		if (size <= limit) return [];
		return [
			`"${name}" is ${size} B gzipped, ${size - limit} B over its limit of ${limit} B`,
		];
	});
}

/** What an app pays for importing everything from one file: bundled, minified and gzipped. */
async function measure(file: string): Promise<number> {
	const { outputFiles } = await build({
		bundle: true,
		entryPoints: [file],
		format: "esm",
		minify: true,
		target: "es2020",
		write: false,
	});
	return outputFiles.reduce(
		(total, output) => total + gzipSync(output.contents, { level: 9 }).length,
		0,
	);
}

async function main(): Promise<void> {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const paths = Object.entries(pkg.exports).flatMap(([name, target]) =>
		typeof target === "string" ? [] : [{ name, file: root + target.import }],
	);
	const sizes = Object.fromEntries(
		await Promise.all(
			paths.map(async ({ name, file }) => [name, await measure(file)] as const),
		),
	);
	for (const [name, size] of Object.entries(sizes)) {
		console.log(`size: "${name}" ${size} B gzipped`);
	}
	const problems = findSizeProblems(sizes, budget);
	for (const problem of problems) console.error(`size: ${problem}`);
	if (problems.length > 0) process.exit(1);
}

if (process.argv[1] === import.meta.filename) await main();
