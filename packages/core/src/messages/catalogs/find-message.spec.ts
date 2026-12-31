import { describe, expect, it } from "vitest";

import { findMessage } from "./find-message.ts";

const messages = { title: "Shop", cart: { empty: "", items: { one: "One" } } };

describe(findMessage, () => {
	it("prefers nested messages and falls back to literal dotted keys", () => {
		const mixed = {
			cart: { title: "Cart", "items.one": "One" },
			"cart.title": "Flat",
			"cart.empty": "Empty",
		};
		expect(findMessage(mixed, "cart.title")).toBe("Cart");
		expect(findMessage(mixed, "cart.empty")).toBe("Empty");
		expect(findMessage(mixed, "cart.items.one")).toBe("One");
		expect(
			findMessage({ "cart.items": { one: "Single" } }, "cart.items.one"),
		).toBe("Single");
	});

	it.each([
		["title", "Shop"],
		["cart.items.one", "One"],
		["cart.empty", ""],
	])("finds %s", (key, text) => {
		expect(findMessage(messages, key)).toBe(text);
	});

	it.each([
		["", "an empty key"],
		["nope", "an unknown key"],
		["cart", "a group"],
		["title.more", "a key below a text"],
		["cart..items", "an empty part"],
		["constructor", "a name every object has"],
		["__proto__.constructor.name", "a path through the prototype"],
	])("finds nothing for %o, %s", (key) => {
		expect(findMessage(messages, key)).toBeUndefined();
	});
});
