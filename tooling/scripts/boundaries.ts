import { readdirSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";

type Violation = {
	file: string;
	line: number;
	rule: string;
	message: string;
};

/**
 * Checks what the files of a package import. Run it from the folder of the package.
 *
 * `boundaries.json` there lists the folders of `src/`, each with the folders and packages it may import. A new
 * folder is added to it first.
 */
type Folders = Readonly<Record<string, readonly string[]>>;

/** The public entry. It may import every folder, and the packages listed for it. No folder may import it. */
const entry = "index.ts";

/** Not on every runtime. React Native Hermes has none of them. */
const runtimeGlobals = /\b(?:process\.|Buffer\b|__dirname\b|require\()/gu;
const imports =
	/\bfrom\s*["'](?<from>[^"']+)["']|\bimport\s*\(?\s*["'](?<bare>[^"']+)["']/gu;
const comments = /\/\*[\s\S]*?\*\/|(?<=^|[^:])\/\/[^\n]*/gmu;

/** The part of a path right under `src/`: a folder, or a file such as `index.ts`. */
function folderOf(file: string): string {
	return file.split("/")[1] ?? "";
}

/** The rule an import breaks, with the reason, or `undefined` when it is fine. */
function checkImport(
	specifier: string,
	file: string,
	folders: Folders,
): Pick<Violation, "rule" | "message"> | undefined {
	if (specifier.startsWith("node:") || builtinModules.includes(specifier)) {
		return {
			rule: "no-node-builtins",
			message: `"${specifier}" only exists in Node`,
		};
	}
	const own = folderOf(file);
	if (!specifier.startsWith(".")) {
		if (folders[own]?.includes(specifier)) return undefined;
		return {
			rule: "no-packages",
			message: `"${specifier}" is a package that boundaries.json does not allow in "${own}"`,
		};
	}
	const target = folderOf(path.posix.join(path.posix.dirname(file), specifier));
	if (own === entry || own === target || folders[own]?.includes(target)) {
		return undefined;
	}
	return {
		rule: "folder-direction",
		message: `"${own}" may not import "${target}"`,
	};
}

/** Finds the broken rules in one file. `file` is relative to the package, like `src/core/a.ts`. */
function findViolations(
	source: string,
	file: string,
	folders: Folders,
): Violation[] {
	const folder = folderOf(file);
	if (folder !== entry && !folders[folder]) {
		const message = `"${folder}" is not a known folder, name it by feature and add it to boundaries.json`;
		return [{ file, line: 1, rule: "unknown-folder", message }];
	}

	// Blank comments out, so their words are not read as code and lines keep their number.
	const code = source.replaceAll(comments, (text) =>
		text.replaceAll(/[^\n]/gu, " "),
	);
	const lineAt = (index: number) => code.slice(0, index).split("\n").length;
	const violations: Violation[] = [];

	for (const match of code.matchAll(imports)) {
		const specifier = match.groups?.from ?? match.groups?.bare ?? "";
		const problem = checkImport(specifier, file, folders);
		if (problem) {
			violations.push({ file, line: lineAt(match.index), ...problem });
		}
	}
	for (const match of code.matchAll(runtimeGlobals)) {
		violations.push({
			file,
			line: lineAt(match.index),
			rule: "no-runtime-globals",
			message: `"${match[0]}" is not on every runtime`,
		});
	}
	return violations;
}

function main(): void {
	const root = process.cwd();
	const folders = JSON.parse(
		readFileSync(path.join(root, "boundaries.json"), "utf-8"),
	) as Folders;
	const files = readdirSync(path.join(root, "src"), { recursive: true })
		.map((name) => path.posix.join("src", String(name)))
		.filter(
			(name) => /\.tsx?$/u.test(name) && !/\.(?:spec|tst)\.tsx?$/u.test(name),
		);
	const violations = files.flatMap((file) =>
		findViolations(readFileSync(path.join(root, file), "utf-8"), file, folders),
	);
	for (const { file, line, rule, message } of violations) {
		console.error(`${file}:${line} ${rule}: ${message}`);
	}
	if (violations.length > 0) process.exit(1);
	console.log(`boundaries: ${files.length} file(s) ok`);
}

main();
