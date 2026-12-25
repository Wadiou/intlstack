import { describe, expectTypeOf, it } from "vitest";

import type { SameKeys } from "./catalogs.types.ts";

const en = { title: "Cart", cart: { empty: "Empty", items: "Items" } } as const;
type En = typeof en;

describe("messages of the other languages", () => {
	it("accepts other texts under the same keys", () => {
		const fr = {
			title: "Panier",
			cart: { empty: "Vide", items: "Articles" },
		} satisfies SameKeys<En>;

		expectTypeOf(fr.title).toEqualTypeOf<string>();
	});

	it("refuses a missing, extra or misplaced key", () => {
		// @ts-expect-error `cart.items` is missing
		({ title: "", cart: { empty: "" } }) satisfies SameKeys<En>;
		// @ts-expect-error `extra` is in no other language
		({ title: "", extra: "", cart: en.cart }) satisfies SameKeys<En>;
		// @ts-expect-error `cart` is a group
		({ title: "", cart: "" }) satisfies SameKeys<En>;
	});
});
