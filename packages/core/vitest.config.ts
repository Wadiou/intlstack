import { defineConfig } from "vitest/config";

const include = ["{scripts,src,tests}/**/*.spec.ts"];
/** Specs that only check types. They are compiled, never run. */
const typesOnly = "src/**/*.spec-d.ts";

export default defineConfig({
	test: {
		environment: "node",
		include,
		typecheck: { enabled: true, include: [...include, typesOnly] },
	},
});
