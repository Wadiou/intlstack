import { defineConfig } from "vitest/config";

/** What runs. The types are tested by TSTyche, in the `.tst.ts` files. */
export default defineConfig({
	test: {
		environment: "node",
		include: ["{src,tests}/**/*.spec.ts"],
	},
});
