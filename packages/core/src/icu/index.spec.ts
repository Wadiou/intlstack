import { describe, expect, it, vi } from "vitest";

import { createTranslator, defineConfig } from "../index.ts";
import { icuSkeletons } from "./index.ts";

const messages = {
	en: {
		scaled: "{amount, number, ::scale/1000 group-off precision-integer}",
		integer: "{amount, number, ::group-off}",
		quarter: "{when, date, ::yQQQQ}",
		time: "{when, time, ::HHmmssSSS}",
		rich: "<b>{n, plural, other {{n, number, ::unit/meter unit-width-full-name}}}</b>",
		bad: "{n, number, ::not-a-skeleton}",
	},
};

describe("skeleton dispatch", () => {
	it("uses the fallback message language and the reader time zone", () => {
		const skeletons = vi.fn<() => string>(() => "rendered");
		const config = defineConfig({
			locales: ["en", "fr"],
			defaultLocale: "en",
			skeletons,
		});
		const t = createTranslator({
			config,
			messages,
			locale: "fr",
			timeZone: "Europe/Paris",
		});
		expect(t("time", { when: new Date(0) })).toBe("rendered");
		expect(skeletons).toHaveBeenCalledExactlyOnceWith(
			"time",
			"HHmmssSSS",
			0,
			"en",
			"Europe/Paris",
		);
	});
});

// Set the system version explicitly. Node may embed a different ICU release.
describe.runIf(process.env.INTLSTACK_ICU_MAJOR)("ICU4C", () => {
	const onError = vi.fn<() => void>();
	const setup = () => {
		const skeletons = icuSkeletons(
			Number(process.env.INTLSTACK_ICU_MAJOR),
			process.env.INTLSTACK_ICU_LIBRARY,
		);
		const config = defineConfig({
			locales: ["en"],
			defaultLocale: "en",
			skeletons,
			onError,
		});
		return createTranslator({
			config,
			messages,
			locale: "en",
			timeZone: "UTC",
		});
	};

	it("formats scaled numbers and preserves exact integers through buffer growth", () => {
		const t = setup();
		expect(t("scaled", { amount: 2.5 })).toBe("2500");
		const digits = "1234567890".repeat(20);
		expect(t("integer", { amount: BigInt(digits) })).toBe(
			digits.padStart(200, "0"),
		);
	});

	it("uses locale-specific date patterns and supports nested rich plurals", () => {
		const t = setup();
		expect(t("quarter", { when: 0 })).toContain("1st quarter");
		expect(t("time", { when: 123 })).toBe("00:00:00.123");
		expect(
			t.rich("rich", { n: 2, b: (parts) => parts.join("") }),
		).toStrictEqual(["2 meters"]);
	});

	it("routes ICU syntax errors through the configured handler", () => {
		const t = setup();
		expect(t("bad", { n: 1 })).toBe("bad");
		expect(onError).toHaveBeenCalledWith(
			expect.objectContaining({ code: "INVALID_MESSAGE" }),
			expect.anything(),
		);
	});
});
