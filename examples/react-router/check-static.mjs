import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const output = new URL("build/static/client/", import.meta.url);
for (const [locale, prefix, slug, title] of [
	["en", "", "about", "About us"],
	["fr", "france/", "a-propos", "À propos"],
	["ar", "ar/", "about", "من نحن"],
]) {
	for (const path of [prefix, `${prefix}${slug}/`]) {
		const html = await readFile(new URL(`${path}index.html`, output), "utf-8");
		assert.ok(html.includes(`lang="${locale}"`));
		assert.ok(html.includes(`href="/${prefix}${slug}"`));
		assert.ok(html.includes(title));

		const dataPath = path.slice(0, -1) || "_root";
		const data = await readFile(new URL(`${dataPath}.data`, output), "utf-8");
		assert.ok(data.includes(title));
	}
}
