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
	// Oxlint keeps the name `jsdoc` for its own smaller built-in plugin.
	jsPlugins: [{ name: "jsdoc-js", specifier: "eslint-plugin-jsdoc" }],
	ignorePatterns: [
		"**/.source/**",
		"**/routeTree.gen.ts",
		"**/dist/**",
		"**/.output/**",
		"tmp/**",
		"apps/docs-dev/content/**",
	],
	rules: {
		// Off for good: functions are hoisted, and a file leads with its main export.
		"no-use-before-define": "off",
		// Off for good: functions stay `async` to give a promise, even with nothing to `await`.
		"require-await": "off",
		// Off for good: docs cards look icons up by name from a string in the MDX.
		"import/namespace": "off",
		// Off for good: the code uses function declarations, not `const f = () => {}`.
		"func-style": "off",
		// Off for good: TypeScript already checks that a switch covers every case of a union.
		"default-case": "off",
		// Off for good: a one-line `if` without braces is the style used.
		curly: "off",
		// Off for good: `import { type X }` inline is the style used.
		"import/consistent-type-specifier-style": "off",
		// The mark that lets a bundler drop a call nobody uses has to be inline.
		"no-inline-comments": ["error", { ignorePattern: "@__PURE__" }],
		// Off for good: `type` aliases are used in place of `interface`.
		"typescript/consistent-type-definitions": "off",
	},
	overrides: [
		{
			// The library is documented like storiha: a summary, every parameter and what is returned.
			files: ["packages/core/src/**/*.ts"],
			excludeFiles: ["**/*.spec.ts", "**/*.spec-d.ts"],
			rules: {
				"jsdoc-js/require-jsdoc": [
					"error",
					{ contexts: ["ClassDeclaration", "TSTypeAliasDeclaration"] },
				],
				"jsdoc-js/require-description": "error",
				"jsdoc-js/require-param": ["error", { checkConstructors: false }],
				"jsdoc-js/require-param-description": "error",
				"jsdoc-js/check-param-names": "error",
				"jsdoc-js/require-returns": "error",
				"jsdoc-js/require-returns-description": "error",
				// The types come from TypeScript, not from the comment.
				"jsdoc-js/no-types": "error",
				"jsdoc/require-throws-type": "off",
			},
		},
		{
			files: ["**/*.spec.ts", "**/*.spec-d.ts"],
			plugins: ["vitest"],
			rules: {
				// Off for good: specs are named `.spec.ts` and sit beside the code they test.
				"vitest/consistent-test-filename": "off",
			},
		},
		{
			// These files are only compiled, so `@ts-expect-error` is their assertion.
			files: ["**/*.spec-d.ts"],
			plugins: ["vitest"],
			rules: { "vitest/expect-expect": "off" },
		},
	],
});
