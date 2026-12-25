import { defineConfig } from "vitest/config";

/** The core is tested from its source, through the `paths` of the TypeScript config. */
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: { environment: "node", include: ["src/**/*.spec.ts"] },
});
