import { defineConfig } from "vitest/config";

const include = ["{scripts,src,tests}/**/*.spec.ts"];

export default defineConfig({
	test: { environment: "node", include, typecheck: { enabled: true, include } },
});
