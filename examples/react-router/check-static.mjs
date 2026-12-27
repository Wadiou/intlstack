import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const output = new URL("build/static/client/", import.meta.url);
for (const [locale, prefix, title] of [
	["en", "", "About us"],
	["fr", "fr/", "À propos"],
	["ar", "ar/", "من نحن"],
]) {
	for (const path of [prefix, `${prefix}about/`]) {
		const html = await readFile(new URL(`${path}index.html`, output), "utf-8");
		assert.ok(html.includes(`lang="${locale}"`));
		assert.ok(html.includes(`href="/${prefix}about"`));
		assert.ok(html.includes(title));

		const dataPath = path.slice(0, -1) || "_root";
		const data = await readFile(new URL(`${dataPath}.data`, output), "utf-8");
		assert.ok(data.includes(title));
	}
}
