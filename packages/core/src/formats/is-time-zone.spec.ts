import { describe, expect, it } from "vitest";

import { isTimeZone } from "./is-time-zone.ts";

describe(isTimeZone, () => {
	it.each(["Europe/Paris", "UTC", "Asia/Kolkata"])("knows %s", (name) => {
		expect(isTimeZone(name)).toBeTruthy();
	});

	it.each(["Europe/Pariss", "", "constructor"])("refuses %j", (name) => {
		expect(isTimeZone(name)).toBeFalsy();
	});
});
