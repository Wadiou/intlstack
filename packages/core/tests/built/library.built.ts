import { expect, it } from "vitest";

import type * as Library from "../../src/index.ts";
import { runApp } from "./app.ts";

/** In a variable, so TypeScript does not look for a build that may not exist yet. */
const name = "intlstack";

it("works in an app that imports the built library by its name", async () => {
	const library: typeof Library = await import(name);

	expect(runApp(library)).toStrictEqual({
		shown: {
			hello: "Hello Sam",
			quoted: "It's {Sam}",
			invited: "his party",
			cartEmpty: "Empty",
			cartMany: "Many items",
			appStyle: "3 B (en)",
			fallback: "Hola Sam",
			rich: ["Read (the [terms])"],
			has: [true, false, false],
			directions: ["rtl", "ltr", "rtl"],
		},
		withoutProblems: true,
		intl: {
			cartOne: "One item",
			items: "1,200 items",
			number: "1,234.5",
			date: "January 1, 1970",
			list: "a and b",
			relative: "3 days ago",
		},
		configError: "DUPLICATE_LOCALE: en (it is in `locales` twice)",
		brokenMessage: "broken",
	});
});

it("shares one namespace helper between core and the existing state entry", async () => {
	const core: typeof Library = await import(name);
	const state: typeof import("../../src/state/index.ts") = await import(
		`${name}/state`
	);
	expect(core.translateIn).toBe(state.translateIn);
	const config = core.defineConfig({
		locales: ["en", "fr"],
		defaultLocale: "en",
	});
	const catalog = core.createCatalog({
		config,
		messages: { en: { cart: { title: "Hello {name}" } }, fr: {} },
	});
	const reader = catalog.forLocale("fr");
	const cart = core.translateIn(reader.t, "cart");
	expect(cart.raw("title")).toBe("Hello {name}");
	expect(cart("title", { name: "Sam" })).toBe("Hello Sam");
});
