import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/**
 * Prints the gzipped size of every built file and compares it with `size-budget.json`.
 * A budget of `null` means "not set yet": the size is only reported. Budgets are set after the engine exists.
 */
const root = fileURLToPath(new URL("../", import.meta.url));
const budgets = JSON.parse(
	readFileSync(path.join(root, "size-budget.json"), "utf-8"),
) as Record<string, number | null>;

function listFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const entry = path.join(dir, name);
		if (statSync(entry).isDirectory()) return listFiles(entry);
		return entry.endsWith(".js") ? [entry] : [];
	});
}

let failed = false;
let total = 0;
for (const file of listFiles(path.join(root, "dist"))) {
	const name = path.relative(root, file);
	const bytes = gzipSync(readFileSync(file)).length;
	const budget = budgets[name];
	const over = typeof budget === "number" && bytes > budget;
	total += bytes;
	failed ||= over;
	console.log(
		`${name}: ${bytes} B gzip (${typeof budget === "number" ? `budget ${budget}${over ? ", OVER" : ""}` : "no budget set"})`,
	);
}
console.log(`total: ${total} B gzip`);
if (failed) process.exit(1);
