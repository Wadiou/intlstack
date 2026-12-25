import { defineConfig } from "vitest/config";

/** Tests the built library. Apart from the others, because it needs `pnpm build` first. */
export default defineConfig({
	test: { environment: "node", include: ["tests/built/*.built.ts"] },
});
