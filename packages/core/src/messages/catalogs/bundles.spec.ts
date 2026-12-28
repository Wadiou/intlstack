import { describe, expect, it, vi } from "vitest";

import { defineConfig } from "../../config/define-config.ts";
import { createI18n } from "../../state/state.wiring.ts";
import { createCatalog } from "./create-catalog.ts";

const config = defineConfig({
	locales: ["en", "fr", "es"],
	defaultLocale: "en",
});
const en = { title: "Shop" };
const fr = { title: "Boutique" };

describe("composed catalogs", () => {
	it("uses the parent's fallback chain independently for each namespace", () => {
		const common = createCatalog({ config, messages: { en, fr } });
		const checkout = createCatalog({
			config,
			messages: { en: { title: "Checkout" } },
		});
		const parent = defineConfig({
			locales: ["en", "fr", "es"],
			defaultLocale: "en",
			fallback: { es: ["fr"] },
		});
		const catalog = createCatalog({
			config: parent,
			bundles: { common, checkout },
		});
		const { t, messages } = catalog.forLocale("es");
		expect(t("common.title")).toBe("Boutique");
		expect(t("checkout.title")).toBe("Checkout");
		expect(messages).toStrictEqual({
			en: { common: en, checkout: { title: "Checkout" } },
			fr: { common: fr },
		});
		expect(common.forLocale("es").t("title")).toBe("Shop");
	});

	it("shares downloads across simultaneous requests and keeps lazy catalogs asynchronous", async () => {
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const spanish = vi.fn<() => Promise<typeof fr>>(async () => ({
			title: "Tienda",
		}));
		const common = createCatalog({
			config,
			messages: { en, fr: french, es: spanish },
		});
		const page = createCatalog({ config, bundles: { common } });
		const [first, second] = await Promise.all([
			page.forLocale("fr"),
			common.forLocale("fr"),
		]);
		expect(first.messages.fr?.common).toBe(second.messages.fr);
		expect(french).toHaveBeenCalledOnce();
		expect(spanish).not.toHaveBeenCalled();
		await common.forLocale("es");
		const warmed = createCatalog({ config, bundles: { default: common } });
		await expect(warmed.forLocale("fr")).resolves.toMatchObject({
			messages: { fr: { default: fr } },
		});
		expect(first.messages).toStrictEqual({
			en: { common: en },
			fr: { common: fr },
		});
	});

	it("restores nested messages from the serialized snapshot", async () => {
		const common = createCatalog({
			config,
			messages: { en, fr: async () => ({ default: fr }) },
		});
		const shop = createCatalog({ config, bundles: { default: common } });
		const page = createCatalog({ config, bundles: { shop } });
		const { messages, locale } = await page.forLocale("fr");
		const payload = JSON.stringify(messages);
		const restored = createI18n({
			config,
			locale,
			messages: JSON.parse(payload) as typeof messages,
		});
		expect(restored.t("shop.default.title")).toBe("Boutique");
	});

	it("keeps the current locale on failure and retries only the failed bundle", async () => {
		const onError = vi.fn<() => void>();
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const retry = vi
			.fn<() => Promise<typeof fr>>(async () => fr)
			.mockRejectedValueOnce(new Error("offline"));
		const common = createCatalog({ config, messages: { en, fr: french } });
		const checkout = createCatalog({ config, messages: { en, fr: retry } });
		const parent = defineConfig({
			locales: ["en", "fr", "es"],
			defaultLocale: "en",
			onError,
		});
		const catalog = createCatalog({
			config: parent,
			bundles: { common, checkout },
		});
		const app = createI18n({ catalog });
		await app.setLocale("fr");
		expect(app.locale).toBe("en");
		expect(onError).toHaveBeenCalledOnce();
		await app.setLocale("fr");
		expect(app.t("checkout.title")).toBe("Boutique");
		expect(french).toHaveBeenCalledOnce();
		expect(retry).toHaveBeenCalledTimes(2);
	});
});
