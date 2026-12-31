import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { expect, it, vi } from "vitest";

import type * as Library from "../../src/index.ts";
import type * as State from "../../src/state/index.ts";

const name = "intlstack";

it("shares one lazy download with a second installation of the packed library", async () => {
	const folder = mkdtempSync(path.join(tmpdir(), "intlstack-"));
	try {
		const archive = path.join(folder, "core.tgz");
		execFileSync("pnpm", ["pack", "--out", archive]);
		execFileSync("tar", ["-xzf", archive, "-C", folder]);
		const other: typeof Library = await import(
			pathToFileURL(path.join(folder, "package/dist/index.js")).href
		);
		const core: typeof Library = await import(name);
		const state: typeof State = await import(`${name}/state`);
		expect(other.createCatalog).not.toBe(core.createCatalog);
		const errors: string[] = [];
		const config = core.defineConfig({
			locales: ["en", "fr"],
			defaultLocale: "en",
			onError: (error) => errors.push(error.code),
		});
		const load = vi.fn(async () => ({ title: "Cart" }));
		const cart = other.createCatalog({
			config,
			messages: {
				en: load,
				fr: async () => {
					throw new Error("offline");
				},
			},
		});
		const app = state.createI18n({ catalog: cart });
		const catalog = core.createCatalog({ config, bundles: { cart } });
		const page = state.createI18n({ config, messages: { en: {} } });
		const [, reader, registered] = await Promise.all([
			app.setLocale("en"),
			catalog.forLocale("en"),
			page.addBundles({ cart }),
		]);
		expect([
			app.t("title"),
			reader.t("cart.title"),
			registered.t("cart.title"),
		]).toStrictEqual(["Cart", "Cart", "Cart"]);
		expect(load).toHaveBeenCalledTimes(1);
		await app.setLocale("fr");
		expect(errors).toStrictEqual(["LOAD_FAILED"]);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
});
