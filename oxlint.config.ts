import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import vitest from "ultracite/oxlint/vitest";

/**
 * Root Oxlint config: the Ultracite `core` and `vitest` presets, adjusted below.
 *
 * Every adjustment starts with its kind:
 * - `Off for good:` the rule does not fit how this codebase is written.
 * - `Off for now:`  the rule is wanted, but needs work of its own first.
 * - `Option:`       the rule stays on, with its behaviour tuned.
 */
export default defineConfig({
	extends: [core, vitest],
	ignorePatterns: [
		"**/.source/**",
		"**/routeTree.gen.ts",
		"**/dist/**",
		"**/.output/**",
		"tmp/**",
		"apps/docs-dev/content/**",
	],
	rules: {
		// Off for now: the package entries are empty until their milestone fills them in.
		"unicorn/no-empty-file": "off",
		// Off for good: functions are hoisted, and a file leads with its main export.
		"no-use-before-define": "off",
		// Off for good: functions stay `async` to give a promise, even with nothing to `await`.
		"require-await": "off",
		// Off for good: docs cards look icons up by name from a string in the MDX.
		"import/namespace": "off",
		// Off for good: the code uses function declarations, not `const f = () => {}`.
		"func-style": "off",
		// Off for good: a one-line `if` without braces is the style used.
		curly: "off",
		// Off for good: `import { type X }` inline is the style used.
		"import/consistent-type-specifier-style": "off",
		// Off for good: `type` aliases are used in place of `interface`.
		"typescript/consistent-type-definitions": "off",
	},
	overrides: [
		{
			files: ["**/*.spec.ts"],
			plugins: ["vitest"],
			rules: {
				// Off for good: specs are named `.spec.ts` and sit beside the code they test.
				"vitest/consistent-test-filename": "off",
			},
		},
	],
});
