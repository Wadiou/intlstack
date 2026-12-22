/* oxlint-disable no-template-curly-in-string -- semantic-release fills in ${...} placeholders itself */
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

import { verifyRelease } from "./release.guard.mjs";
import { preset, releaseRules } from "./release.rules.mjs";

const require = createRequire(import.meta.url);
const commitAnalyzer = require("@semantic-release/commit-analyzer");
const releaseNotesGenerator = require("@semantic-release/release-notes-generator");

const packageDir = "packages/core";

/** Keep only the commits that changed a file in the published package. */
function filterCommits(commits) {
	return commits.filter((commit) => {
		try {
			return execSync(
				`git diff-tree --no-commit-id --name-only -r ${commit.hash}`,
			)
				.toString()
				.trim()
				.split("\n")
				.some((file) => file.startsWith(`${packageDir}/`));
		} catch {
			return false;
		}
	});
}

const corePackagePlugin = {
	verifyRelease,
	analyzeCommits: (pluginConfig, context) =>
		commitAnalyzer.analyzeCommits(pluginConfig, {
			...context,
			commits: filterCommits(context.commits),
		}),
	generateNotes: (pluginConfig, context) =>
		releaseNotesGenerator.generateNotes(pluginConfig, {
			...context,
			commits: filterCommits(context.commits),
		}),
};

const releaseCommitMessage =
	"chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}";

/** @type {import('semantic-release').GlobalConfig} */
export default {
	tagFormat: "v${version}",
	branches: ["main"],
	plugins: [
		[corePackagePlugin, { preset, releaseRules }],
		[
			"@semantic-release/changelog",
			{ changelogFile: `${packageDir}/CHANGELOG.md` },
		],
		[
			"@semantic-release/exec",
			{
				execCwd: packageDir,
				// `npm pkg set` edits package.json only: no `npm version`, no workspace traversal.
				prepareCmd: "npm pkg set version=${nextRelease.version}",
				// pnpm understands the catalog: and workspace: protocols. Provenance needs the CI token (see release.yml).
				publishCmd: "pnpm publish --no-git-checks --access public",
			},
		],
		[
			"@semantic-release/git",
			{
				assets: [`${packageDir}/CHANGELOG.md`, `${packageDir}/package.json`],
				message: releaseCommitMessage,
			},
		],
		"@semantic-release/github",
	],
};
