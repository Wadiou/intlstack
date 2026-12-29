import { describe, expect, it, vi } from "vitest";

import { createCatalog, defineConfig } from "../../index.ts";

const config = defineConfig({
	locales: ["en", "fr", "fr-CA", "es"],
	defaultLocale: "en",
	fallback: { es: ["fr"] },
});
const en = { title: "Shop", cart: "Cart" };
const fr = { title: "Boutique" };

describe(createCatalog, () => {
	it("invalidates lazy groups and leaves saved translators intact", async () => {
		let version = 0;
		const child = createCatalog({
			config,
			messages: {
				en,
				fr: async () => {
					version += 1;
					return { title: String(version) };
				},
			},
		});
		const parent = createCatalog({ config, bundles: { child } });
		const first = await parent.forLocale("fr");
		parent.invalidate("fr");
		const [next, shared] = await Promise.all([
			parent.forLocale("fr"),
			child.forLocale("fr"),
		]);
		expect(first.t.raw("child.title")).toBe("1");
		expect(next.t.raw("child.title")).toBe("2");
		expect(shared.t.raw("cart")).toBe("Cart");
		expect(version).toBe(2);
	});

	it("ignores stale results after invalidation during a download", async () => {
		let finish!: (value: typeof fr) => void;
		// oxlint-disable-next-line promise/avoid-new -- control the stale response ordering
		const slow = new Promise<typeof fr>((resolve) => {
			finish = resolve;
		});
		let first = true;
		const catalog = createCatalog({
			config,
			messages: {
				en,
				fr: () => {
					if (!first) return Promise.resolve(fr);
					first = false;
					return slow;
				},
			},
		});
		const stale = catalog.forLocale("fr");
		catalog.invalidate();
		const fresh = await catalog.forLocale("fr");
		finish(en);
		const previous = await stale;
		expect(previous.t.raw("title")).toBe(fresh.t.raw("title"));
	});

	it("preserves a downloaded default group alongside other keys", async () => {
		const source = { default: en, title: "Store" };
		const catalog = createCatalog({
			config,
			messages: { en: async () => source },
		});
		const { t } = await catalog.forLocale("en");
		expect(t("default.title")).toBe("Shop");
		expect(t("title")).toBe("Store");
	});

	it("skips malformed groups while looking for a fallback", async () => {
		const catalog = createCatalog({
			config,
			messages: {
				en: { nav: { title: "Shop" } },
				fr: async () => JSON.parse('{"nav":null,"items":["bad"]}'),
			},
		});
		const { t } = await catalog.forLocale("fr");
		expect(t.has("nav.title")).toBeTruthy();
		expect(t("nav.title")).toBe("Shop");
		expect(t.has("items.0")).toBeFalsy();
	});

	it("preserves bigint counts in plain and rich plurals", () => {
		const { t } = createCatalog({
			config,
			messages: {
				en: {
					total: "{n, plural, other {#}}",
					left: "{n, plural, offset:2 =9007199254740995 {<b>#</b>} one {one} other {many}}",
				},
			},
		}).forLocale("en");
		expect(t("total", { n: 9_007_199_254_740_993n })).toBe(
			"9,007,199,254,740,993",
		);
		expect(
			t.rich<string>("left", {
				n: 9_007_199_254_740_995n,
				b: (parts) => parts.join(""),
			}),
		).toStrictEqual(["9,007,199,254,740,993"]);
	});

	it("downloads a shared fallback once, and nothing before it is needed", async () => {
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const catalog = createCatalog({
			config,
			messages: { en, fr: french, es: { title: "Tienda" } },
		});
		await catalog.forLocale("en");
		expect(french).not.toHaveBeenCalled();

		const [canadian, spanish] = await Promise.all([
			catalog.forLocale("fr-CA"),
			catalog.forLocale("es"),
		]);
		expect(french).toHaveBeenCalledOnce();
		expect(canadian.t("title")).toBe("Boutique");
		expect(spanish.t("title")).toBe("Tienda");
	});

	it("accepts a file with a default export, and messages with a key named default", async () => {
		const catalog = createCatalog({
			config,
			messages: {
				en: async () => ({ default: en }),
				fr: async () => ({ ...fr, default: "Par défaut" }),
			},
		});
		const { t } = await catalog.forLocale("fr");
		expect(t("title")).toBe("Boutique");
		expect(t("cart")).toBe("Cart");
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

		await expect(catalog.forLocale("fr")).rejects.toMatchObject({
			code: "LOAD_FAILED",
		});
		await expect(catalog.forLocale("fr")).resolves.toMatchObject({
			locale: "fr",
		});
		expect(english).toHaveBeenCalledOnce();
		expect(french).toHaveBeenCalledTimes(2);
	});
});

describe("the tools of one locale", () => {
	const day = Date.UTC(2026, 0, 1, 23, 30);
	const dates = { paid: "Paid on {day, date, short}" };

	it("shares one download across readers with different time zones", async () => {
		const source = vi.fn<() => Promise<typeof dates>>(async () => dates);
		const catalog = createCatalog({ config, messages: { en: source } });
		const [east, west] = await Promise.all([
			catalog.forLocale("en", { timeZone: "asia/tokyo" }),
			catalog.forLocale("en", { timeZone: "America/New_York" }),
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
	});

	it("keeps the requested locale when messages come from a fallback", () => {
		const catalog = createCatalog({ config, messages: { en, fr } });
		const spanish = catalog.forLocale("es");
		const english = catalog.forLocale("en");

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
		const reader = catalog.forLocale("en", { timeZone: "Unknown/Zone" });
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
		await expect(catalog.forLocale("fr")).rejects.toMatchObject({
			code: "LOAD_FAILED",
		});
		const reader = await catalog.forLocale("fr");
		expect(reader.t("cart")).toBe("Cart");
	});

	it("still gives a promise once every locale is downloaded", async () => {
		const catalog = createCatalog({
			config,
			messages: { en, fr: async () => fr },
		});
		await catalog.forLocale("fr");
		expect(catalog.forLocale("fr")).toBeInstanceOf(Promise);
	});

	it("gives the messages of the locale and its fallbacks, and no others", async () => {
		const catalog = createCatalog({
			config,
			messages: {
				en,
				fr: async () => ({ default: fr }),
				es: { title: "Tienda" },
			},
		});
		const french = await catalog.forLocale("fr-CA");
		expect(french.messages).toStrictEqual({ en, fr });
		const english = await catalog.forLocale("en");
		expect(english.messages).toStrictEqual({ en });
	});
});
