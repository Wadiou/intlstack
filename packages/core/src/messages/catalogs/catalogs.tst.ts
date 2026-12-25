import { describe, expect, it } from "tstyche";

import type {
	MessageGroup,
	MessageKey,
	Messages,
	MessagesIn,
	SameKeys,
} from "./catalogs.types.ts";

/** A text on its own, and one two groups deep. */
type En = { title: string; cart: { total: { label: string } } };

describe("SameKeys", () => {
	it("keeps the keys and takes any text", () => {
		expect<SameKeys<{ title: "Shop"; cart: { empty: "Empty" } }>>().type.toBe<{
			readonly title: string;
			readonly cart: { readonly empty: string };
		}>();
	});

	it("accepts the same keys in another language", () => {
		expect<SameKeys<En>>().type.toBeAssignableFrom({
			title: "Boutique",
			cart: { total: { label: "Total" } },
		});
	});

	it("refuses a missing key", () => {
		expect<SameKeys<En>>().type.not.toBeAssignableFrom({ title: "Boutique" });
	});

	it("refuses an extra key", () => {
		expect<SameKeys<En>>().type.not.toBeAssignableFrom({
			title: "Boutique",
			cart: { total: { label: "Total" } },
			extra: "",
		});
	});

	it("refuses a text where a group should be", () => {
		expect<SameKeys<En>>().type.not.toBeAssignableFrom({
			title: "Boutique",
			cart: "Panier",
		});
	});
});

describe("MessageKey", () => {
	it("gives the keys that lead to a text, with a dot for each group", () => {
		expect<MessageKey<En>>().type.toBe<"title" | "cart.total.label">();
	});

	it("is any string when the messages are only known when the app runs", () => {
		expect<MessageKey<Messages>>().type.toBe<string>();
	});

	it("is any string when the messages were not loaded", () => {
		expect<MessageKey<never>>().type.toBe<string>();
	});
});

describe("MessageGroup", () => {
	it("gives every group, with a dot for one inside another", () => {
		expect<MessageGroup<En>>().type.toBe<"cart" | "cart.total">();
	});

	it("is nothing when there are only texts", () => {
		expect<MessageGroup<{ title: string }>>().type.toBe<never>();
	});

	it("is any string when the messages are not known", () => {
		expect<MessageGroup<Messages>>().type.toBe<string>();
		expect<MessageGroup<never>>().type.toBe<string>();
	});
});

describe("MessagesIn", () => {
	it("gives what a group holds", () => {
		expect<MessagesIn<En, "cart">>().type.toBe<{ total: { label: string } }>();
		expect<MessagesIn<En, "cart.total">>().type.toBe<{ label: string }>();
	});

	it("gives everything when no group is named", () => {
		expect<MessagesIn<En, never>>().type.toBe<En>();
	});

	it("is never for a group that does not exist", () => {
		expect<MessagesIn<En, "nope">>().type.toBe<never>();
		expect<MessagesIn<En, "cart.nope">>().type.toBe<never>();
	});
});
