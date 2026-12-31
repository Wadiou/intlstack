import { describe, expect, it } from "vitest";

import { asIntlstackError, asLoadError } from "./as-intlstack-error.ts";
import { IntlstackError } from "./intlstack-error.ts";

describe(IntlstackError, () => {
	it("is a real error that carries its code", () => {
		const error = new IntlstackError("NO_LOCALES");

		expect(error).toBeInstanceOf(Error);
		expect(error).toBeInstanceOf(IntlstackError);
		expect(error.name).toBe("IntlstackError");
		expect(error.code).toBe("NO_LOCALES");
	});

	it("says how to fix it in its message", () => {
		expect(new IntlstackError("NO_LOCALES").message).toBe(
			"NO_LOCALES: add a locale to `locales`",
		);
	});

	it("adds the detail to its message", () => {
		const error = new IntlstackError("DUPLICATE_LOCALE", { detail: "fr" });

		expect(error.message).toBe(
			"DUPLICATE_LOCALE: fr (it is in `locales` twice)",
		);
	});

	it("keeps the error that caused it", () => {
		const cause = new Error("inner");

		expect(new IntlstackError("INVALID_LOCALE", { cause }).cause).toBe(cause);
	});

	it("has no cause property when there is none", () => {
		expect(new IntlstackError("NO_LOCALES")).not.toHaveProperty("cause");
	});

	it("points its stack at the code that created it", () => {
		expect(new IntlstackError("NO_LOCALES").stack).toContain(
			"intlstack-error.spec.ts",
		);
	});
});

describe(asIntlstackError, () => {
	it("preserves a recognized error from another installation", () => {
		const foreign = Object.assign(new Error("offline"), {
			name: "IntlstackError",
			code: "LOAD_FAILED",
		});
		expect(asLoadError(foreign, "fr")).toBe(foreign);
	});

	it("wraps a plain object even when it claims to be a load error", () => {
		const cause = { name: "IntlstackError", code: "LOAD_FAILED" };
		const result = asLoadError(cause, "fr");
		expect(result).toBeInstanceOf(IntlstackError);
		expect(result.code).toBe("LOAD_FAILED");
		expect(result.cause).toBe(cause);
	});

	it("keeps the formatting default and rejects unknown codes", () => {
		const cause = Object.assign(new Error("unknown"), {
			name: "IntlstackError",
			code: "toString",
		});
		expect(asIntlstackError(cause, "price").code).toBe("FORMAT_FAILED");
		const original = new IntlstackError("INVALID_VALUE");
		expect(asIntlstackError(original, "price")).toBe(original);
	});
});
