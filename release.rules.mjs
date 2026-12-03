/**
 * Release rules while the project stays in 0.x.
 *
 * - A breaking change bumps the minor, never the major, so `1.0.0` is never reached by accident.
 * - A feature, fix, performance change or refactor bumps the patch.
 * - Everything else (docs, style, chore, ci, build, test) makes no release.
 *
 * npm's caret treats a 0.x minor as breaking, so users on `^0.1.0` do not get a breaking change by surprise.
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
