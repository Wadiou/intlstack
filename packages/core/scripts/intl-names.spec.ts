import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const source = readFileSync(
	new URL("../src/core/intl/intl-names.types.ts", import.meta.url),
	"utf-8",
);

/** The names of one generated type. */
function namesOf(type: string): string[] {
	const [, body = ""] = source.split(`export type ${type} =`);
	const [list = ""] = body.split(";");
	return [...list.matchAll(/"(?<name>[^"]+)"/gu)].map(([, name = ""]) => name);
}

describe("generated names of Intl", () => {
	it("has only names Intl accepts", () => {
		const refused = [
			...namesOf("TimeZone").filter((timeZone) => {
				try {
					return !new Intl.DateTimeFormat("en", { timeZone });
				} catch {
					return true;
				}
			}),
			...namesOf("SimpleUnit").filter(
				(unit) => !Intl.supportedValuesOf("unit").includes(unit),
			),
		];

		expect(refused).toStrictEqual([]);
	});

	it("has the old and the new name of a zone, and UTC", () => {
		expect(namesOf("TimeZone")).toStrictEqual(
			expect.arrayContaining(["Asia/Calcutta", "Asia/Kolkata", "UTC"]),
		);
	});

	it("has every kind of name", () => {
		expect(namesOf("Currency")).toContain("EUR");
		expect(namesOf("NumberingSystem")).toContain("latn");
		expect(namesOf("Calendar")).toContain("gregory");
	});
});
