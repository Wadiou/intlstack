import { defineConfig } from "vitest/config";

/** Our other packages are tested from their source, through the `paths` of the TypeScript config. */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: "happy-dom",
		include: ["src/**/*.spec.{ts,tsx}"],
		restoreMocks: true,
		unstubEnvs: true,
		setupFiles: ["tests/setup.ts"],
	},
});
