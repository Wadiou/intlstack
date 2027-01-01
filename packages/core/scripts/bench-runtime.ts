import { strict as assert } from "node:assert";
import { performance } from "node:perf_hooks";

import { createCatalog, defineConfig, translateIn } from "../src/index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const catalog = createCatalog({
	config,
	messages: {
		en: {
			title: "Shop",
			hello: "Hi {name}",
			cart: { pay: "Pay", items: "{n, plural, one {# item} other {# items}}" },
		},
		fr: { title: "Boutique" },
	},
});
const { t, format } = catalog.forLocale("en");
const french = catalog.forLocale("fr");
const cart = translateIn(t, "cart");

// Keep the loop synchronous so promise overhead doesn't dominate simple lookups.
function measure(name: string, expected: string, run: () => string) {
	assert.equal(run(), expected);
	const samples: number[] = [];
	const iterations = 50_000;
	for (let round = 0; round < 11; round += 1) {
		let length = 0;
		const start = performance.now();
		for (let i = 0; i < iterations; i += 1) length += run().length;
		const elapsed = performance.now() - start;
		assert.equal(length, expected.length * iterations);
		if (round >= 2) samples.push((elapsed * 1000) / iterations);
	}
	console.log(name, samples.toSorted((a, b) => a - b)[4]?.toFixed(3), "µs/op");
}

measure("Plain text", "Shop", () => t("title"));
measure("Raw message", "Hi {name}", () => t.raw("hello"));
measure("Interpolation", "Hi Ana", () => t("hello", { name: "Ana" }));
measure("Nested key", "Pay", () => t("cart.pay"));
measure("Scoped key", "Pay", () => cart("pay"));
measure("Fallback", "Pay", () => french.t("cart.pay"));
measure("Plural", "3 items", () => cart("items", { n: 3 }));
measure("Number", "1,234", () => format.number(1234));
