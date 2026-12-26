import { describe, expect, it, vi } from "vitest";

import { defineConfig } from "../config/define-config.ts";
import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import { attempt } from "./attempt.ts";

const setup = () => {
	const onError = vi.fn<(error: IntlstackError) => void>();
	return {
		config: defineConfig({ locales: ["en"], defaultLocale: "en", onError }),
		onError,
	};
};

describe(attempt, () => {
	it("gives the answer, now or later", async () => {
		const { config, onError } = setup();

		await expect(attempt(config, "LOAD_FAILED", () => "fr")).resolves.toBe(
			"fr",
		);
		await expect(
			attempt(config, "LOAD_FAILED", () => Promise.resolve("fr")),
		).resolves.toBe("fr");
		expect(onError).not.toHaveBeenCalled();
	});

	it.each<[string, () => Promise<string>]>([
		["later", () => Promise.reject(new Error("Offline"))],
		[
			"at once",
			() => {
				throw new Error("Offline");
			},
		],
	])("reports what fails %s, and gives nothing", async (_, work) => {
		const { config, onError } = setup();

		await expect(attempt(config, "LOAD_FAILED", work)).resolves.toBeUndefined();
		expect(onError).toHaveBeenCalledOnce();
		expect(onError.mock.calls[0]?.[0]).toMatchObject({
			code: "LOAD_FAILED",
			cause: new Error("Offline"),
		});
	});
});
