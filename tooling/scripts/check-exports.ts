import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

/**
 * Packs the built package, installs the tarball into an empty project and imports every export from there.
 * Run it from the folder of the package. Packages of this workspace it depends on are packed too, so build them first.
 * It also proves that importing the package adds no global (the `sideEffects: false` promise).
 */
const root = process.cwd();
const pkg = JSON.parse(
	readFileSync(path.join(root, "package.json"), "utf-8"),
) as {
	name: string;
	peerDependencies?: Record<string, string>;
	peerDependenciesMeta?: Record<string, { optional?: boolean }>;
	exports: Record<string, string | { types?: string; import?: string }>;
};

if (!existsSync(path.join(root, "dist"))) {
	console.error("exports: dist is missing, run `pnpm build` first");
	process.exit(1);
}

/** Finds the folder of a package, and of every package of this workspace that it needs, directly or not. */
function findFolders(folder: string, found = new Set<string>()): Set<string> {
	if (found.has(folder)) return found;
	found.add(folder);

	const file = path.join(folder, "package.json");
	const { dependencies = {} } = JSON.parse(readFileSync(file, "utf-8")) as {
		dependencies?: Record<string, string>;
	};
	const { resolve } = createRequire(file);
	for (const [name, version] of Object.entries(dependencies)) {
		if (!version.startsWith("workspace:")) continue;
		findFolders(path.dirname(resolve(`${name}/package.json`)), found);
	}

	return found;
}

const work = mkdtempSync(path.join(tmpdir(), "intlstack-exports-"));
try {
	for (const folder of findFolders(root)) {
		execFileSync("pnpm", ["pack", "--pack-destination", work], {
			cwd: folder,
			stdio: "ignore",
		});
	}
	const tarballs = readdirSync(work)
		.filter((name) => name.endsWith(".tgz"))
		.map((name) => path.join(work, name));
	const project = path.join(work, "project");
	mkdirSync(project);
	writeFileSync(
		path.join(project, "package.json"),
		'{"name":"scratch","type":"module","private":true}',
	);
	// npm adds the required peers by itself, but not the optional ones, which some exports need.
	const optionalPeers = Object.entries(pkg.peerDependencies ?? {}).filter(
		([name]) => pkg.peerDependenciesMeta?.[name]?.optional,
	);
	execFileSync(
		"npm",
		[
			"install",
			"--silent",
			"--ignore-scripts",
			...tarballs,
			...optionalPeers.map(([name, range]) => `${name}@${range}`),
		],
		{ cwd: project, stdio: "inherit" },
	);

	const specifiers = Object.keys(pkg.exports)
		.filter((key) => key !== "./package.json")
		.map((key) => (key === "." ? pkg.name : `${pkg.name}/${key.slice(2)}`));

	// A framework can add globals of its own, so it is loaded before the globals are counted.
	// `import { NextResponse } from "next/server.js"` in our files loads "next/server.js".
	const built = readdirSync(path.join(root, "dist"), { recursive: true })
		.map(String)
		.filter((file) => file.endsWith(".js"))
		.map((file) => readFileSync(path.join(root, "dist", file), "utf-8"))
		.join("\n");
	const peers = Object.keys(pkg.peerDependencies ?? {});
	const frameworks = [
		...new Set(
			[...built.matchAll(/from "(?<name>[^"]+)"/gu)].map(
				({ groups }) => groups?.name,
			),
		),
	].filter((name) =>
		peers.some((peer) => name === peer || name?.startsWith(`${peer}/`)),
	);
	const probe = `
		for (const framework of ${JSON.stringify(frameworks)}) await import(framework);
		const before = new Set(Reflect.ownKeys(globalThis));
		for (const specifier of ${JSON.stringify(specifiers)}) await import(specifier);
		const added = Reflect.ownKeys(globalThis).filter((key) => !before.has(key));
		if (added.length > 0) {
			console.error("importing added globals: " + added.map(String).join(", "));
			process.exit(1);
		}
		console.log("exports: ${specifiers.length} path(s) import, no globals added");
	`;
	execFileSync("node", ["--input-type=module", "-e", probe], {
		cwd: project,
		stdio: "inherit",
	});

	const shipped = readdirSync(path.join(project, "node_modules", pkg.name), {
		recursive: true,
	}).map(String);
	const spec = shipped.find((file) => file.includes(".spec"));
	if (spec) {
		console.error(`exports: the spec ${spec} would be published`);
		process.exit(1);
	}

	for (const value of Object.values(pkg.exports)) {
		if (typeof value === "string") continue;
		for (const file of [value.types, value.import]) {
			if (
				file &&
				!existsSync(path.join(project, "node_modules", pkg.name, file))
			) {
				console.error(`exports: ${file} is listed but not in the tarball`);
				process.exit(1);
			}
		}
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}
