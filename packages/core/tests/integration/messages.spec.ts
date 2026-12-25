import { describe, expect, it } from "vitest";

import { createMessageWriters } from "../../src/messages/messages.wiring.ts";

const en = createMessageWriters("en", {
	formats: { number: { money: { style: "currency", currency: "EUR" } } },
})("UTC").write;

describe("ICU messages in English", () => {
	it.each([
		["Hello {name}!", { name: "Sam" }, "Hello Sam!"],
		["It''s '{name}'", {}, "It's {name}"],
		[
			"{n, plural, =0 {No items} one {# item} other {# items}}",
			{ n: 0 },
			"No items",
		],
		[
			"{n, plural, =0 {No items} one {# item} other {# items}}",
			{ n: 1 },
			"1 item",
		],
		["{n, plural, one {# item} other {# items}}", { n: 1200 }, "1,200 items"],
		["{n, plural, one {# item} other {# items}}", { n: 1.5 }, "1.5 items"],
		[
			"{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}",
			{ n: 22 },
			"22nd",
		],
		[
			"{n, plural, offset:1 =0 {Nobody} =1 {{a}} one {{a} and # other} other {{a} and # others}} liked it",
			{ n: 3, a: "Ann" },
			"Ann and 2 others liked it",
		],
		[
			"{g, select, female {{n, plural, one {her photo} other {her # photos}}} other {{n, plural, one {their photo} other {their # photos}}}}",
			{ g: "female", n: 4 },
			"her 4 photos",
		],
		[
			"{price, number, money}, {off, number, percent} off",
			{ price: 5, off: 0.2 },
			"€5.00, 20% off",
		],
		["Due {d, date, long}", { d: Date.UTC(2026, 0, 5) }, "Due January 5, 2026"],
	])("writes %s", (message, values, expected) => {
		expect(en(message, values)).toBe(expected);
	});
});

describe("other languages", () => {
	it("uses the plural rules and digits of Arabic", () => {
		const ar = createMessageWriters("ar-EG")("UTC").write;
		const message =
			"{n, plural, zero {z} one {o} two {t} few {f #} many {m} other {x}}";

		expect([0, 1, 2, 3, 11, 100].map((n) => ar(message, { n }))).toStrictEqual([
			"z",
			"o",
			"t",
			"f ٣",
			"m",
			"x",
		]);
	});

	it("uses the three plural cases of Polish", () => {
		const pl = createMessageWriters("pl")("UTC").write;
		const message =
			"{n, plural, one {# plik} few {# pliki} many {# plików} other {# pliku}}";

		expect([1, 2, 5, 22, 1.5].map((n) => pl(message, { n }))).toStrictEqual([
			"1 plik",
			"2 pliki",
			"5 plików",
			"22 pliki",
			"1,5 pliku",
		]);
	});
});
