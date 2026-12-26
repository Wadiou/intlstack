import { describe, expect, it, vi } from "vitest";

import { createCatalog, createTranslator, defineConfig } from "../../index.ts";

const config = defineConfig({
	locales: ["en", "fr", "fr-CA", "es"],
	defaultLocale: "en",
	fallback: { es: ["fr"] },
});
const en = { title: "Shop", cart: "Cart" };
const fr = { title: "Boutique" };

describe(createCatalog, () => {
	it("shares lazy fallbacks but returns only the languages each reader needs", async () => {
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const catalog = createCatalog({
			config,
			messages: { en, fr: french, es: { title: "Tienda" } },
		});
		expect(french).not.toHaveBeenCalled();

		const [canadian, spanish] = await Promise.all([
			catalog.load("fr-CA"),
			catalog.load("es"),
		]);
		expect(french).toHaveBeenCalledOnce();
		expect(canadian).toStrictEqual({ en, fr });
		expect(spanish).toStrictEqual({ en, fr, es: { title: "Tienda" } });
		await expect(catalog.load("en")).resolves.toStrictEqual({ en });
	});

	it("accepts a module and a plain catalog with a key named default", async () => {
		const catalog = createCatalog({
			config,
			messages: {
				en: async () => ({ default: en }),
				fr: async () => ({ ...fr, default: "Par défaut" }),
			},
		});
		const messages = await catalog.load("fr");
		const t = createTranslator({
			config: catalog.config,
			messages,
			locale: "fr",
		});
		expect(t("title")).toBe("Boutique");
		expect(t("cart")).toBe("Cart");
		expect(messages.fr?.default).toBe("Par défaut");
	});

	it("retries a failed loader without repeating successful downloads", async () => {
		const english = vi.fn<() => Promise<typeof en>>(async () => en);
		const french = vi
			.fn<() => Promise<typeof fr>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(fr);
		const catalog = createCatalog({
			config,
			messages: { en: english, fr: french },
		});

		await expect(catalog.load("fr")).rejects.toMatchObject({
			code: "LOAD_FAILED",
		});
		await expect(catalog.load("fr")).resolves.toStrictEqual({ en, fr });
		expect(english).toHaveBeenCalledOnce();
		expect(french).toHaveBeenCalledTimes(2);
	});
});
