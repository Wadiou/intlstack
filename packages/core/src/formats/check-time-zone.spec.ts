import { afterEach, describe, expect, it, vi } from "vitest";

import { checkTimeZone } from "./check-time-zone.ts";

describe(checkTimeZone, () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("gives the name of a time zone the way Intl writes it", () => {
		expect(checkTimeZone("Europe/Paris")).toBe("Europe/Paris");
		expect(checkTimeZone("europe/PARIS")).toBe("Europe/Paris");
	});

	it.each(["Nope/Zone", "", " UTC"])("refuses %j", (name) => {
		expect(() => checkTimeZone(name)).toThrow(
			expect.objectContaining({ code: "INVALID_TIME_ZONE" }),
		);
	});

	it("accepts any name where there is no Intl to ask", () => {
		vi.stubGlobal("Intl", undefined);

		expect(checkTimeZone("Europe/Paris")).toBe("Europe/Paris");
	});
});
