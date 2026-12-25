import { defineConfig } from "vitest/config";

/** The core is tested from its source, through the `paths` of the TypeScript config. */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: "happy-dom",
		include: ["src/**/*.spec.tsx"],
		restoreMocks: true,
		setupFiles: ["tests/setup.ts"],
	},
});
