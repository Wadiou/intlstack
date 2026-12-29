import { strict as assert } from "node:assert";
import { performance } from "node:perf_hooks";

import { createCatalog, defineConfig } from "../src/index.ts";
import { createI18n } from "../src/state/index.ts";

// Measure registration overhead separately from network and JSON parsing.
const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const base = createCatalog({
	config,
	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
});
const cart = createCatalog({
	config,
	messages: { en: { pay: "Pay" }, fr: { pay: "Payer" } },
});
const features = { cart };
const app = await createI18n({ catalog: base }).addBundles(features);
const before = app.getSnapshot();
await app.addBundles(features);
assert.equal(app.getSnapshot(), before);
await app.setLocale("fr");
assert.equal(app.t("cart.pay"), "Payer");

async function measure(name: string, run: (index: number) => Promise<unknown>) {
	const samples: number[] = [];
	const iterations = 10_000;
	// Discard two warmup rounds before taking the median of nine samples.
	for (let round = 0; round < 11; round += 1) {
		const start = performance.now();
		for (let i = 0; i < iterations; i += 1) {
			// oxlint-disable-next-line no-await-in-loop -- each operation must finish before the next begins
			await run(i);
		}
		if (round >= 2)
			samples.push(((performance.now() - start) * 1000) / iterations);
	}
	const median = samples
		.toSorted((a, b) => a - b)
		.at(Math.floor(samples.length / 2));
	console.log(name, median?.toFixed(3), "µs/op");
}

await measure("Create instance and register", () =>
	createI18n({ catalog: base }).addBundles(features),
);
await measure("Register same bundle again", () => app.addBundles(features));
await measure("Switch between loaded locales", (i) =>
	app.setLocale(i % 2 === 0 ? "en" : "fr"),
);
