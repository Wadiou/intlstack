import { describe, expect, it } from "vitest";

import {
	createError,
	errorCodes,
	isIntlstackError,
} from "../src/shared/errors.ts";

describe("errors", () => {
	it("carries the code, a prefixed message and the hint", () => {
		const error = createError(errorCodes.noLocales, "no locales", "add one");
		expect(error).toBeInstanceOf(Error);
		expect(error.code).toBe("no_locales");
		expect(error.message).toBe("intlstack: no locales");
		expect(error.hint).toBe("add one");
	});

	it("is recognized by the guard", () => {
		expect(
			isIntlstackError(createError(errorCodes.noLocales, "x")),
		).toBeTruthy();
	});

	it("rejects other values", () => {
		for (const value of [
			new Error("x"),
			{ name: "IntlstackError", code: "no_locales" },
			Object.assign(new Error("x"), { name: "IntlstackError", code: "nope" }),
			null,
			"no_locales",
		]) {
			expect(isIntlstackError(value)).toBeFalsy();
		}
	});
});
