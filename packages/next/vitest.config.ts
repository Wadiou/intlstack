import { defineConfig } from "vitest/config";

/** Our other packages are tested from their source, through the `paths` of the TypeScript config. */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: { include: ["src/**/*.spec.ts"], restoreMocks: true },
});
