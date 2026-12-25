import { describe, expect, it } from "vitest";

import { defineConfig } from "../../config/define-config.ts";
import { createTranslator } from "../messages.wiring.ts";
import { translateIn } from "./translate-in.ts";

const t = createTranslator({
	config: defineConfig({ locales: ["en"], defaultLocale: "en" }),
	locale: "en",
	messages: {
		en: { title: "Shop", cart: { items: "{n} items", bold: "<b>{n}</b>" } },
	},
});

describe(translateIn, () => {
	it("looks in the group", () => {
		const inCart = translateIn(t, "cart");

		expect(inCart("items", { n: 3 })).toBe("3 items");
		expect(
			inCart.rich("bold", {
				b: (children: readonly string[]) => `[${children.join("")}]`,
				n: 3,
			}),
		).toStrictEqual(["[3]"]);
		expect([inCart.has("items"), inCart.has("title")]).toStrictEqual([
			true,
			false,
		]);
	});

	it("gives the same function back without a group", () => {
		expect(translateIn(t)).toBe(t);
	});
});
