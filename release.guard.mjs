/**
 * Keeps the project in 0.x until it is deliberately stabilized.
 *
 * semantic-release gives a first release the version 1.0.0 whatever the rules say, and no rule stops a later
 * major. This fails both cases loudly. It runs in `verifyRelease`, the first step that knows both versions.
 */
export function verifyRelease(_pluginConfig, context) {
	if (!context.lastRelease?.version) {
		throw new Error(
			"No previous release found. Create the tag v0.0.0 on the first commit so the first release is 0.x.",
		);
	}
	const version = context.nextRelease?.version ?? "";
	if (!version.startsWith("0.")) {
		throw new Error(
			`Refusing to publish ${version}: the project stays in 0.x until it is stable. Edit release.guard.mjs when stabilizing.`,
		);
	}
}
