import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import react from "ultracite/oxlint/react";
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
	jsPlugins: [
		{ name: "jsdoc-js", specifier: "eslint-plugin-jsdoc" },
		{ name: "stylistic", specifier: "@stylistic/eslint-plugin" },
	],
	ignorePatterns: [
		"packages/core/tests/formatjs/upstream/**",
		"**/.source/**",
		"**/.react-router/**",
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
		// Off for good: its replacement, `toSorted`, is newer than the browsers the library supports.
		"unicorn/no-array-sort": "off",
		// Off for good: its replacement, the Cookie Store API, is newer than the browsers the library supports.
		"unicorn/no-document-cookie": "off",
		// Off for good: some work has to wait for the step before it.
		"no-await-in-loop": "off",
		// Off for good: the `next` of a middleware gives a promise, it is not an old Node callback.
		"node/callback-return": "off",
		// Off for good: `type` aliases are used in place of `interface`.
		"typescript/consistent-type-definitions": "off",
	},
	overrides: [
		{
			// The library is documented like storiha: a summary, every parameter and what is returned.
			files: ["packages/*/src/**/*.ts"],
			excludeFiles: ["**/*.spec.ts", "**/*.tst.ts"],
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
			// Steps are easier to see with a blank line between them.
			files: ["packages/*/src/**/*.{ts,tsx}"],
			rules: {
				"stylistic/padding-line-between-statements": [
					"error",
					// After an `if`, `for` or `try` with braces.
					{ blankLine: "always", prev: "block-like", next: "*" },
					// Around each function.
					{ blankLine: "always", prev: "function", next: "*" },
					{ blankLine: "always", prev: "*", next: "function" },
				],
			},
		},
		{
			files: [
				"packages/{react,tanstack-react,next,react-router}/**/*.{ts,tsx}",
			],
			plugins: react.plugins,
			rules: react.rules,
		},
		{
			files: ["packages/*/src/**/*.{ts,tsx}"],
			excludeFiles: ["**/*.spec.{ts,tsx}", "**/intlstack-error.ts"],
			rules: {
				// Each error of the library has a code, from the one list in the core.
				"no-restricted-globals": [
					"error",
					...["Error", "TypeError", "RangeError"].map((name) => ({
						name,
						message: "Use IntlstackError, with a code of `error-texts.ts`.",
					})),
				],
			},
		},
		{
			files: ["packages/*/src/index.ts"],
			rules: {
				// Off for good: a package for a framework passes on our other packages, so an app installs only one.
				"oxc/no-barrel-file": "off",
			},
		},
		{
			files: ["**/*.spec.{ts,tsx}"],
			plugins: ["vitest"],
			rules: {
				// Off for good: specs are named `.spec.ts` and sit beside the code they test.
				"vitest/consistent-test-filename": "off",
			},
		},
	],
});
