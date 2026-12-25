/**
 * Release rules. The project stays in 0.x, and there is no stable version planned.
 *
 * Breaking changes are welcome:
 *
 * - The old way is removed, not deprecated. Old versions get no fixes, people upgrade.
 * - The commit has a `!`, as in `feat(core)!: rename a thing`, and a `BREAKING CHANGE:` line that says what to
 *   write now. Both end up in the changelog.
 * - It bumps the minor: `0.1.4` becomes `0.2.0`. npm does not install that by itself for people on `^0.1.0`.
 *
 * A feature, fix, performance change or refactor bumps the patch. Everything else (docs, style, chore, ci, build,
 * test) makes no release.
 */
export const releaseRules = [
	{ breaking: true, release: "minor" },
	{ type: "feat", release: "patch" },
	{ type: "fix", release: "patch" },
	{ type: "perf", release: "patch" },
	{ type: "refactor", release: "patch" },
];

/** The conventionalcommits preset understands `feat(scope)!:`, which the default angular preset does not. */
export const preset = "conventionalcommits";
