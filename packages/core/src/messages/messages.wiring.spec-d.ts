import { describe, expectTypeOf, it } from "vitest";

import { defineConfig } from "../config/define-config.ts";
import { createTranslator } from "./messages.wiring.ts";

/** Stands for the element of a framework. */
type Element = { readonly tag: string };

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const messages = {
	en: { title: "", cart: { items: "" } },
	fr: { title: "", extra: "" },
};
const t = createTranslator({ config, locale: "fr", messages });

describe("types of the keys", () => {
	it("takes the keys of the default locale", () => {
		expectTypeOf(t("title")).toEqualTypeOf<string>();
		expectTypeOf(t("cart.items")).toEqualTypeOf<string>();
	});

	it("refuses any other key", () => {
		// @ts-expect-error a typo
		t("titel");
		// @ts-expect-error a group is not a text
		t("cart");
		// @ts-expect-error only French has it
		t("extra");
		// @ts-expect-error a typo
		t.rich("titel");
	});

	it("refuses messages of a locale the app does not have", () => {
		// @ts-expect-error "de" is not a locale of the config
		createTranslator({ config, locale: "en", messages: { en: {}, de: {} } });
	});
});

describe("types of the values", () => {
	it("takes what a message can show", () => {
		t("title", { a: "", b: 1, c: 1n, d: true, e: new Date() });
	});

	it("refuses what it cannot show", () => {
		// @ts-expect-error an object
		t("title", { a: {} });
		// @ts-expect-error nothing
		t("title", { a: undefined });
		// @ts-expect-error a function is for rich
		t("title", { a: () => "" });
	});
});

describe("types of rich", () => {
	it("gives texts and what the tags became", () => {
		const parts = t.rich("title", { b: (): Element => ({ tag: "b" }) });

		expectTypeOf(parts).toEqualTypeOf<readonly (string | Element)[]>();
	});

	it("gives only texts when no tag makes something else", () => {
		expectTypeOf(t.rich("title")).toEqualTypeOf<readonly string[]>();
		expectTypeOf(t.rich("title", { n: 1 })).toEqualTypeOf<readonly string[]>();
		expectTypeOf(t.rich("title", { b: () => "" })).toEqualTypeOf<
			readonly string[]
		>();
	});

	it("tells a tag what is inside it", () => {
		t.rich<Element>("title", {
			b: (children) => {
				expectTypeOf(children).toEqualTypeOf<readonly (string | Element)[]>();
				return { tag: "b" };
			},
		});
	});

	it("takes tags that become different things, when their types are named", () => {
		const parts = t.rich<Element | URL>("title", {
			b: (): Element => ({ tag: "b" }),
			n: (): URL => new URL("https://example.com"),
		});

		expectTypeOf(parts).toEqualTypeOf<readonly (string | Element | URL)[]>();
	});
});

describe("types of has", () => {
	it("narrows a string to a key", () => {
		const key = String("title");
		if (t.has(key)) expectTypeOf(key).toEqualTypeOf<"title" | "cart.items">();
	});
});
