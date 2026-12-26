/* oxlint-disable no-template-curly-in-string -- semantic-release fills in ${...} placeholders itself */
import { execSync } from "node:child_process";
import { createRequire } from "node:module";

import { verifyRelease } from "./release.guard.mjs";
import { preset, releaseRules } from "./release.rules.mjs";

const require = createRequire(import.meta.url);
const commitAnalyzer = require("@semantic-release/commit-analyzer");
const releaseNotesGenerator = require("@semantic-release/release-notes-generator");

/** All packages have the same version, so an app never gets two versions of the core. */
const packages = "packages/";

/** Keep only the commits that changed a file in a package. The docs and the examples make no version. */
function filterCommits(commits) {
	return commits.filter((commit) => {
		try {
			return execSync(
				`git diff-tree --no-commit-id --name-only -r ${commit.hash}`,
			)
				.toString()
				.trim()
				.split("\n")
				.some((file) => file.startsWith(packages));
		} catch {
			return false;
		}
	});
}

const packagesPlugin = {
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
		[packagesPlugin, { preset, releaseRules }],
		["@semantic-release/changelog", { changelogFile: "CHANGELOG.md" }],
		[
			"@semantic-release/exec",
			{
				// `npm pkg set` only edits the package.json of each package.
				prepareCmd:
					"for dir in packages/*/; do (cd $dir && npm pkg set version=${nextRelease.version}) || exit 1; done",
				// A new package is private until its name exists on npm, so it is skipped.
				// pnpm packs, so `workspace:*` becomes the real version. npm sends it, because it signs in by itself on
				// GitHub (trusted publishing), without a token.
				publishCmd:
					"for dir in packages/*/; do grep -q '\"private\": true' $dir/package.json && continue; (cd $dir && pnpm pack --out package.tgz && npm publish package.tgz && rm package.tgz) || exit 1; done",
			},
		],
		[
			"@semantic-release/git",
			{
				assets: ["CHANGELOG.md", "packages/*/package.json"],
				message: releaseCommitMessage,
			},
		],
		"@semantic-release/github",
	],
};
