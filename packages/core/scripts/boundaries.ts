import { readdirSync, readFileSync, statSync } from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type Violation = {
	file: string;
	line: number;
	rule: string;
	message: string;
};

/** Packages the core must never import: frameworks, UI libraries and tooling. */
const bannedPackages = [
	"react",
	"react-dom",
	"react-native",
	"solid-js",
	"next",
	"react-router",
	"vite",
	"eslint",
	"@tanstack/",
];

/** Globals that only exist on some runtimes. React Native Hermes has none of them. */
const bannedGlobals = [
	{ pattern: /\bprocess\./u, name: "process" },
	{ pattern: /\bBuffer\b/u, name: "Buffer" },
	{ pattern: /\b__dirname\b/u, name: "__dirname" },
	{ pattern: /\brequire\(/u, name: "require()" },
];

/** Which folders of `src/` each folder may not import. `messages` and `routing` stay independent. */
const bannedFolders: Record<string, string[]> = {
	shared: ["messages", "routing"],
	messages: ["routing"],
	routing: ["messages"],
};

const nodeBuiltins = new Set(builtinModules);
const importPattern =
	/(?:^|\s)(?:import|export)\b[^'"]*?from\s*['"](?<from>[^'"]+)['"]|import\(\s*['"](?<dynamic>[^'"]+)['"]\s*\)|(?:^|\s)import\s*['"](?<bare>[^'"]+)['"]/gu;

function isNodeBuiltin(specifier: string): boolean {
	return specifier.startsWith("node:") || nodeBuiltins.has(specifier);
}

function isBannedPackage(specifier: string): boolean {
	return bannedPackages.some((banned) =>
		banned.endsWith("/")
			? specifier.startsWith(banned)
			: specifier === banned || specifier.startsWith(`${banned}/`),
	);
}

/** The top folder under `src/` that a path belongs to. */
function folderOf(file: string): string {
	return file.split("/")[1] ?? "";
}

/** Remove comments so a word in a comment is not read as code. Keeps line numbers. */
function stripComments(source: string): string {
	return source
		.replaceAll(/\/\*[\s\S]*?\*\//gu, (match) =>
			match.replaceAll(/[^\n]/gu, " "),
		)
		.replaceAll(/(?<before>^|[^:])\/\/.*$/gmu, "$<before>");
}

function checkImport(specifier: string, file: string): [string, string] | null {
	if (isNodeBuiltin(specifier)) {
		return ["no-node-builtins", `imports the Node built-in "${specifier}"`];
	}
	if (isBannedPackage(specifier)) {
		return [
			"no-framework-imports",
			`imports "${specifier}", which belongs to another package`,
		];
	}
	if (specifier.startsWith(".")) {
		const target = folderOf(
			path.posix.join(path.posix.dirname(file), specifier),
		);
		if (bannedFolders[folderOf(file)]?.includes(target)) {
			return [
				"no-cross-folder",
				`"${folderOf(file)}" must not import "${target}"`,
			];
		}
	}
	return null;
}

/** Find the rule violations in one source file. `file` is relative to the package, like `src/x/y.ts`. */
export function findViolations(source: string, file: string): Violation[] {
	const violations: Violation[] = [];
	const lines = stripComments(source).split("\n");

	for (const [index, text] of lines.entries()) {
		const line = index + 1;
		for (const match of text.matchAll(importPattern)) {
			const { from, dynamic, bare } = match.groups ?? {};
			const problem = checkImport(from ?? dynamic ?? bare ?? "", file);
			if (problem) {
				violations.push({ file, line, rule: problem[0], message: problem[1] });
			}
		}
		for (const { pattern, name } of bannedGlobals) {
			if (pattern.test(text)) {
				violations.push({
					file,
					line,
					rule: "no-runtime-globals",
					message: `uses ${name}, which is not on every runtime`,
				});
			}
		}
	}
	return violations;
}

function listSourceFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const entry = path.join(dir, name);
		if (statSync(entry).isDirectory()) return listSourceFiles(entry);
		return entry.endsWith(".ts") && !entry.endsWith(".d.ts") ? [entry] : [];
	});
}

function main(): void {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const violations = listSourceFiles(path.join(root, "src")).flatMap((file) =>
		findViolations(readFileSync(file, "utf-8"), path.relative(root, file)),
	);
	for (const v of violations) {
		console.error(`${v.file}:${v.line} ${v.rule}: ${v.message}`);
	}
	if (violations.length > 0) {
		console.error(`\n${violations.length} boundary violation(s)`);
		process.exit(1);
	}
	console.log("boundaries: ok");
}

if (process.argv[1] === import.meta.filename) main();
