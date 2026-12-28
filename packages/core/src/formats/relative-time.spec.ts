import { describe, expect, it } from "vitest";

import { createRelativeTimeFormat, toRelativeTime } from "./relative-time.ts";

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

describe(toRelativeTime, () => {
	it.each([
		[0, 0, "second"],
		[-500, -1, "second"],
		[500, 1, "second"],
		[-90 * minute, -2, "hour"],
		[90 * minute, 2, "hour"],
		[-1.5 * 365 * day, -2, "year"],
		[-400, 0, "second"],
		[-59 * second, -59, "second"],
		[-59.6 * second, -1, "minute"],
		[-59 * minute, -59, "minute"],
		[-59.6 * minute, -1, "hour"],
		[3 * hour, 3, "hour"],
		[23.6 * hour, 1, "day"],
		[-6 * day, -6, "day"],
		[-6.6 * day, -1, "week"],
		[30 * day, 4, "week"],
		[-32 * day, -1, "month"],
		[-300 * day, -10, "month"],
		[-360 * day, -1, "year"],
		[800 * day, 2, "year"],
	])("turns %d ms into %d %s", (milliseconds, count, unit) => {
		expect(toRelativeTime(milliseconds)).toStrictEqual({ count, unit });
	});
});

describe(createRelativeTimeFormat, () => {
	const format = createRelativeTimeFormat("en");

	it("writes the past, the future and now", () => {
		expect(format({ count: -3, unit: "day" })).toBe("3 days ago");
		expect(format({ count: 2, unit: "hour" })).toBe("in 2 hours");
		expect(format({ count: 0, unit: "second" })).toBe("now");
	});

	it("does not say yesterday, because 24 hours ago can be another day", () => {
		expect(format({ count: -1, unit: "day" })).toBe("1 day ago");
	});

	it("has the styles of Intl", () => {
		const month = { count: -3, unit: "month" } as const;

		expect(format(month, "short")).toBe("3 mo. ago");
		expect(format(month, "narrow")).toBe("3mo ago");
		expect(createRelativeTimeFormat("fr")(month)).toBe("il y a 3 mois");
	});

	it("uses the styles of the app", () => {
		const own = createRelativeTimeFormat("en", {
			friendly: { numeric: "auto" },
			tiny: ({ count, unit }, { locale }) => `${locale} ${count}${unit[0]}`,
		});
		const yesterday = { count: -1, unit: "day" } as const;

		expect(own(yesterday, "friendly")).toBe("yesterday");
		expect(own(yesterday, "tiny")).toBe("en -1d");
	});
});
