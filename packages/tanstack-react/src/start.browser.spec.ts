import { describe, expect, it, vi } from "vitest";

import { checkout, config, createAppI18n, fr } from "../tests/app.ts";
import { getRouter } from "../tests/get-router.ts";
import { createCatalog, createI18n } from "./index.ts";

describe("setupI18n in a browser", () => {
	it("keeps application hydration data and locale subscriptions local to each router", async () => {
		const hydrate = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
		const first = await getRouter({ isServer: false, url: "/about", hydrate });
		const other = await getRouter({ isServer: false, url: "/cart" });
		const app = { cart: 1, locale: "warehouse" };
		await first.router.options.hydrate?.({ app, locale: "en" } as never);
		await other.router.options.hydrate?.({ app: {}, locale: "en" } as never);
		expect(hydrate).toHaveBeenCalledExactlyOnceWith(app);
		await first.i18n.setLocale("fr");
		expect(first.router.history.location.href).toBe("/fr/about");
		expect(first.write).toHaveBeenCalledExactlyOnceWith("fr");
		expect(other.router.history.location.href).toBe("/cart");
		expect(other.write).not.toHaveBeenCalled();
	});

	it("awaits feature messages in the app hydration callback after restoring the locale", async () => {
		const i18n = createAppI18n();
		let label: string | undefined;
		const { router, write } = await getRouter({
			isServer: false,
			url: "/fr/checkout",
			i18n,
			hydrate: async () => {
				expect(i18n.locale).toBe("fr");
				const page = await i18n.addBundles({ checkout });
				label = page.t("checkout.pay");
			},
		});
		await router.options.hydrate?.({ app: {}, locale: "fr" } as never);
		expect(i18n.t("title")).toBe("Boutique");
		expect(write).not.toHaveBeenCalled();
		expect(label).toBe("Payer");
		expect(router.history.location.href).toBe("/fr/checkout");
	});

	it("hydrates from a preloaded catalog and reuses French after switching back", async () => {
		const french = vi.fn<() => Promise<typeof fr>>().mockResolvedValue(fr);
		const catalog = createCatalog({
			config,
			messages: { en: { title: "Shop" }, fr: french },
		});
		await catalog.forLocale("fr");
		const { i18n, router, write } = await getRouter({
			isServer: false,
			url: "/fr/about",
			i18n: createI18n({ catalog }),
		});
		await router.options.hydrate?.({ app: {}, locale: "fr" } as never);
		expect(i18n.t("title")).toBe("Boutique");
		expect(write).not.toHaveBeenCalled();
		await i18n.setLocale("en");
		await i18n.setLocale("fr");
		expect(french).toHaveBeenCalledOnce();
		expect(router.history.location.href).toBe("/fr/about");
		await vi.waitFor(() =>
			expect(write.mock.calls).toStrictEqual([["en"], ["fr"]]),
		);
	});

	it("stops hydration when a failed download leaves the wrong locale active", async () => {
		vi.spyOn(console, "error").mockReturnValue();
		const { router, write } = await getRouter({
			isServer: false,
			url: "/fr/about",
			french: () => Promise.reject(new Error("offline")),
		});
		await expect(
			router.options.hydrate?.({ app: {}, locale: "fr" } as never),
		).rejects.toThrow("LOAD_FAILED: fr");
		expect(write).not.toHaveBeenCalled();
	});

	it("starts in the locale of the HTML, and follows the next changes", async () => {
		const { i18n, router, write } = await getRouter({
			isServer: false,
			url: "/fr/about",
		});
		await router.options.hydrate?.({ app: { cart: 1 }, locale: "fr" } as never);
		expect(i18n.t("title")).toBe("Boutique");
		// The server already saved it.
		expect(write).not.toHaveBeenCalled();

		await i18n.setLocale("en");
		expect(router.history.location.href).toBe("/about");
		expect(write).toHaveBeenCalledExactlyOnceWith("en");
	});

	it("keeps the locale in the URL when the server kept it", async () => {
		const { router } = await getRouter({ isServer: false, url: "/en" });
		await router.options.hydrate?.({ app: {}, locale: "en" } as never);

		// When the app starts, TanStack replaces the open URL with this one.
		expect(router.buildLocation({ to: "/" }).publicHref).toBe("/en");
	});
});

describe("setupI18n in a browser, for a page built in advance", () => {
	it("changes to the saved locale after the first render, then follows the next changes", async () => {
		const { i18n, router, write } = await getRouter({
			isServer: false,
			saved: "fr",
			url: "/about?page=2",
		});
		const data = { app: {}, isStatic: true, locale: "en" };
		await router.options.hydrate?.(data as never);
		// React needs the same texts as the HTML first.
		expect(i18n.locale).toBe("en");

		router.emit({ type: "onRendered" } as never);
		await vi.waitFor(() =>
			expect(router.history.location.href).toBe("/fr/about?page=2"),
		);
		expect(router.buildLocation({ to: "/" }).publicHref).toBe("/fr");
		// It was already saved.
		expect(write).not.toHaveBeenCalled();

		await i18n.setLocale("en");
		expect(router.history.location.href).toBe("/about?page=2");
		expect(write).toHaveBeenCalledExactlyOnceWith("en");
	});
});
