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

describe("fixed readers", () => {
	const day = Date.UTC(2026, 0, 1, 23, 30);
	const dates = { paid: "Paid on {day, date, short}" };

	it("shares one download across readers with different time zones", async () => {
		const source = vi.fn<() => Promise<typeof dates>>(async () => dates);
		const catalog = createCatalog({ config, messages: { en: source } });
		const [east, west] = await Promise.all([
			catalog.get({ locale: "en", timeZone: "asia/tokyo" }),
			catalog.get({ locale: "en", timeZone: "America/New_York" }),
		]);

		expect(source).toHaveBeenCalledOnce();
		expect(east.timeZone).toBe("Asia/Tokyo");
		expect([
			east.t("paid", { day }),
			east.format.date(day, "short"),
		]).toStrictEqual(["Paid on 1/2/26", "1/2/26"]);
		expect([
			west.t("paid", { day }),
			west.format.date(day, "short"),
		]).toStrictEqual(["Paid on 1/1/26", "1/1/26"]);
		expect(catalog).not.toHaveProperty("getSync");
	});

	it("keeps the requested locale when messages come from a fallback", async () => {
		const catalog = createCatalog({ config, messages: { en, fr } });
		const spanish = catalog.getSync({ locale: "es" });
		const english = await catalog.get({ locale: "en" });

		expect(english.t("title")).toBe("Shop");
		expect(spanish.locale).toBe("es");
		expect(spanish.t("title")).toBe("Boutique");
		expect(spanish.t("cart")).toBe("Cart");
		expect(Object.isFrozen(spanish)).toBeTruthy();
	});

	it("reports a bad zone once and uses the same fallback for both tools", () => {
		const onError = vi.fn<() => void>();
		const catalog = createCatalog({
			config: defineConfig({
				locales: ["en"],
				defaultLocale: "en",
				timeZone: "Asia/Tokyo",
				onError,
			}),
			messages: { en: dates },
		});
		const reader = catalog.getSync({ locale: "en", timeZone: "Unknown/Zone" });
		expect(reader.timeZone).toBe("Asia/Tokyo");
		expect(reader.t("paid", { day })).toBe("Paid on 1/2/26");
		expect(reader.format.date(day, "short")).toBe("1/2/26");
		expect(onError).toHaveBeenCalledOnce();
	});

	it("rejects when a required fallback fails and retries on the next request", async () => {
		const source = vi
			.fn<() => Promise<typeof en>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(en);
		const catalog = createCatalog({ config, messages: { en: source, fr } });
		await expect(catalog.get({ locale: "fr" })).rejects.toMatchObject({
			code: "LOAD_FAILED",
		});
		const reader = await catalog.get({ locale: "fr" });
		expect(reader.t("cart")).toBe("Cart");
	});
});
