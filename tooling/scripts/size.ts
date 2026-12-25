import { readFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

import { build } from "esbuild";

type Sizes = Readonly<Record<string, number>>;

/** Reads a JSON file of the package. The script runs from the folder of the package. */
function readJson(name: string): unknown {
	return JSON.parse(readFileSync(path.resolve(name), "utf-8"));
}

/** Compares the gzipped size of every exported path with its limit. */
function findSizeProblems(sizes: Sizes, limits: Sizes): string[] {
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

/**
 * What an app pays for importing everything from one file: bundled, minified and gzipped. A framework is left
 * out, because the app has it already.
 */
async function measure(
	file: string,
	external: readonly string[],
): Promise<number> {
	const { outputFiles } = await build({
		bundle: true,
		entryPoints: [file],
		external: [...external],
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
	const { exports, peerDependencies = {} } = readJson("package.json") as {
		exports: Record<string, string | { import: string }>;
		peerDependencies?: Record<string, string>;
	};
	const budget = readJson("size-budget.json") as Sizes;
	const paths = Object.entries(exports).flatMap(([name, target]) =>
		typeof target === "string"
			? []
			: [{ name, file: path.resolve(target.import) }],
	);
	const sizes = Object.fromEntries(
		await Promise.all(
			paths.map(
				async ({ name, file }) =>
					[name, await measure(file, Object.keys(peerDependencies))] as const,
			),
		),
	);
	for (const [name, size] of Object.entries(sizes)) {
		console.log(`size: "${name}" ${size} B gzipped`);
	}
	const problems = findSizeProblems(sizes, budget);
	for (const problem of problems) console.error(`size: ${problem}`);
	if (problems.length > 0) process.exit(1);
}

await main();
