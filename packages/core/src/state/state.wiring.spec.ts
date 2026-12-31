import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../config/config.types.ts";
import { defineConfig } from "../config/define-config.ts";
import { catalogStore } from "../messages/catalogs/catalog-store.ts";
import { createCatalog } from "../messages/catalogs/create-catalog.ts";
import type { Messages } from "../messages/catalogs/messages.types.ts";
import { createI18n } from "./state.wiring.ts";

const en = { hello: "Hello", onlyEnglish: "English" };
const fr = { hello: "Bonjour" };
const de = { hello: "Hallo" };

const nothing = () => {};

/** A download that ends when the test says so. */
function download(messages: Messages) {
	const end = { finish: nothing, fail: nothing };
	// oxlint-disable-next-line promise/avoid-new -- only a new promise can be ended from outside
	const answer = new Promise<Messages>((resolve, reject) => {
		end.finish = () => resolve(messages);
		end.fail = () => reject(new Error("offline"));
	});
	return Object.assign(end, { source: () => answer });
}

function setup() {
	const onError = vi.fn<Behaviour["onError"]>();
	const config = defineConfig({
		locales: ["en", "fr", "de", "ca"],
		defaultLocale: "en",
		fallback: { ca: ["fr"] },
		onError,
	});
	return { config, onError };
}

describe("the current language", () => {
	it("resolves raw messages in chain order without changing the source plural rules", async () => {
		const { config } = setup();
		const original = {
			cart: { items: "{n, plural, one {one} other {many}}", title: "Cart" },
		};
		const app = createI18n({
			config,
			locale: "ca",
			messages: {
				en: original,
				fr: { cart: { title: "Panier" } },
				ca: { heading: "Hola" },
			},
		});
		const saved = app.getSnapshot();
		await app.setLocale("fr");
		expect(saved.messages).toStrictEqual({
			heading: "Hola",
			cart: { title: "Panier", items: original.cart.items },
		});
		expect(saved.messages).toBe(saved.messages);
		expect(app.t("cart.items", { n: 0 })).toBe("many");
		expect(original.cart.title).toBe("Cart");
	});

	it("uses the same translation across dotted and nested fallback shapes", () => {
		const { config } = setup();
		const app = createI18n({
			config,
			locale: "ca",
			messages: {
				en: {
					cart: { label: "Checkout", other: "Other" },
					"menu.title": "Menu",
				},
				fr: { "cart.label": "Payer", menu: { title: "Titre" } },
				ca: { "cart.label": "" },
			},
		});
		const tree = app.getSnapshot().messages;
		expect(tree).toMatchObject({
			cart: { label: app.t.raw("cart.label"), other: "Other" },
			"menu.title": app.t.raw("menu.title"),
		});
		expect(tree["cart.label"]).toBe("");
	});

	it("only walks fallback groups when the resolved tree is requested", () => {
		const { config } = setup();
		const read = vi.fn<() => Messages>(() => ({ label: "Pay" }));
		const app = createI18n({
			config,
			locale: "fr",
			messages: {
				en: {
					get checkout() {
						return read();
					},
				},
				fr,
			},
		});
		expect(read).not.toHaveBeenCalled();
		expect(app.getSnapshot().messages).toMatchObject({
			checkout: { label: "Pay" },
		});
		expect(read).toHaveBeenCalledOnce();
	});

	it("is the default one when none is given", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr } });

		expect(i18n.locale).toBe("en");
		expect(i18n.t("hello")).toBe("Hello");
	});

	it("is the closest one the app has", () => {
		const { config } = setup();
		const i18n = createI18n({ config, locale: "fr-CA", messages: { en, fr } });

		expect(i18n.locale).toBe("fr");
	});

	it("changes at once when the messages are already there", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr } });
		void i18n.setLocale("fr");

		expect(i18n.t("hello")).toBe("Bonjour");
	});
});

describe("listeners", () => {
	it("are called for each change, until they stop listening", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr, de } });
		const listener = vi.fn<() => void>();
		const stop = i18n.subscribe(listener);
		void i18n.setLocale("fr");

		expect(listener).toHaveBeenCalledOnce();

		stop();
		void i18n.setLocale("de");

		expect(listener).toHaveBeenCalledOnce();
	});

	it("are not called when the language is already the current one", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en } });
		const listener = vi.fn<() => void>();
		i18n.subscribe(listener);
		void i18n.setLocale("en");

		expect(listener).not.toHaveBeenCalled();
	});

	it("that are the same function twice are stopped one by one", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr } });
		const listener = vi.fn<() => void>();
		const stop = i18n.subscribe(listener);
		i18n.subscribe(listener);
		stop();
		stop();
		void i18n.setLocale("fr");

		expect(listener).toHaveBeenCalledOnce();
	});
});

describe("downloading a language", () => {
	it("keeps the old texts until the new ones are there", async () => {
		const { config } = setup();
		const french = download(fr);
		const i18n = createI18n({ config, messages: { en, fr: french.source } });
		const changed = i18n.setLocale("fr");

		expect(i18n).toMatchObject({ locale: "en", pending: "fr" });
		expect(i18n.t("hello")).toBe("Hello");

		french.finish();
		await changed;

		expect(i18n).toMatchObject({
			locale: "fr",
			pending: undefined,
		});
		expect(i18n.t("hello")).toBe("Bonjour");
	});

	it("happens once", async () => {
		const { config } = setup();
		const source = vi.fn<() => Promise<Messages>>(async () => fr);
		const i18n = createI18n({ config, messages: { en, fr: source } });

		expect(source).not.toHaveBeenCalled();

		await Promise.all([i18n.setLocale("fr"), i18n.setLocale("fr")]);
		await i18n.setLocale("en");
		await i18n.setLocale("fr");

		expect(source).toHaveBeenCalledOnce();
	});

	it("takes the default export of a file", async () => {
		const { config } = setup();
		const i18n = createI18n({
			config,
			messages: { en, fr: async () => ({ default: fr }) },
		});
		await i18n.setLocale("fr");

		expect(i18n.t("hello")).toBe("Bonjour");
	});

	it("brings the languages it falls back to", async () => {
		const { config } = setup();
		const french = vi.fn<() => Promise<Messages>>(async () => fr);
		const i18n = createI18n({
			config,
			messages: { en, fr: french, ca: async () => ({}) },
		});
		await i18n.setLocale("ca");

		expect(french).toHaveBeenCalledOnce();
		expect(i18n.t("hello")).toBe("Bonjour");
	});
});

describe("quick changes", () => {
	it("skips downloads for a request cancelled before its loader starts", async () => {
		const { config } = setup();
		const source = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const cart = createCatalog({ config, messages: { en, fr: source } });
		const app = createI18n({ config, messages: { en, fr } });
		await app.addBundles({ cart });
		const cancelled = app.setLocale("fr");
		await app.setLocale("en");
		await cancelled;
		expect(source).not.toHaveBeenCalled();
		expect(app.pending).toBeUndefined();
	});

	it("end in the last language, even when an older one arrives later", async () => {
		const { config } = setup();
		const french = download(fr);
		const german = download(de);
		const i18n = createI18n({
			config,
			messages: { en, fr: french.source, de: german.source },
		});
		const first = i18n.setLocale("fr");
		const second = i18n.setLocale("de");
		german.finish();
		await second;
		french.finish();
		await first;

		expect(i18n).toMatchObject({
			locale: "de",
			pending: undefined,
		});
	});

	it("keeps a newer choice made synchronously inside a loader", async () => {
		const { config } = setup();
		const app = createI18n({
			config,
			messages: {
				en,
				fr: async () => {
					await app.setLocale("de");
					return fr;
				},
				de,
			},
		});
		await app.setLocale("fr");
		expect(app.locale).toBe("de");
		expect(app.pending).toBeUndefined();
		expect(app.t("hello")).toBe("Hallo");
	});

	it("keeps request metadata private while changing the time zone", async () => {
		const { config } = setup();
		const french = download(fr);
		const app = createI18n({ config, messages: { en, fr: french.source } });
		const switching = app.setLocale("fr");
		app.setTimeZone("Europe/Paris");
		const pending = app.getSnapshot();
		expect(Object.keys(pending).sort()).toStrictEqual([
			"locale",
			"messages",
			"pending",
			"t",
			"timeZone",
		]);
		expect(Object.isFrozen(pending)).toBeTruthy();
		french.finish();
		await switching;
		expect(pending.pending).toBe("fr");
		expect(app.getSnapshot()).toMatchObject({
			locale: "fr",
			pending: undefined,
			timeZone: "Europe/Paris",
		});
	});

	it("share a download that is still on its way", async () => {
		const { config } = setup();
		const french = download(fr);
		const source = vi.fn<() => Promise<Messages>>(french.source);
		const i18n = createI18n({ config, messages: { en, fr: source, de } });
		void i18n.setLocale("fr");
		void i18n.setLocale("de");
		const again = i18n.setLocale("fr");
		french.finish();
		await again;

		expect(source).toHaveBeenCalledOnce();
		expect(i18n.locale).toBe("fr");
	});

	it("can go back to the current language", async () => {
		const { config } = setup();
		const french = download(fr);
		const i18n = createI18n({ config, messages: { en, fr: french.source } });
		const first = i18n.setLocale("fr");
		await i18n.setLocale("en");

		expect(i18n.pending).toBeUndefined();

		french.finish();
		await first;

		expect(i18n.locale).toBe("en");
	});
});

describe("a failed download", () => {
	it("can retry after the error reporter throws", async () => {
		const { config, onError } = setup();
		const source = vi
			.fn<() => Promise<Messages>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(fr);
		onError.mockImplementationOnce((problem) => {
			throw problem;
		});
		const app = createI18n({ config, messages: { en, fr: source } });
		await expect(app.setLocale("fr")).rejects.toThrow("LOAD_FAILED");
		expect(app.pending).toBeUndefined();
		expect(app.locale).toBe("en");
		await app.setLocale("fr");
		expect(app.locale).toBe("fr");
		expect(source).toHaveBeenCalledTimes(2);
	});

	it("is reported, and the old language stays", async () => {
		const { config, onError } = setup();
		const cause = new Error("offline");
		const i18n = createI18n({
			config,
			messages: { en, fr: () => Promise.reject(cause) },
		});
		await i18n.setLocale("fr");

		expect(i18n).toMatchObject({
			locale: "en",
			pending: undefined,
		});
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				code: "LOAD_FAILED",
				message: expect.stringContaining("LOAD_FAILED: fr"),
				cause,
			}),
			{ key: undefined, locale: "fr" },
		);
	});

	it("is tried again the next time", async () => {
		const { config } = setup();
		const source = vi
			.fn<() => Promise<Messages>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValueOnce(fr);
		const i18n = createI18n({ config, messages: { en, fr: source } });
		await i18n.setLocale("fr");
		await i18n.setLocale("fr");

		expect(i18n.locale).toBe("fr");
	});

	it("is tried again when the source throws at once", async () => {
		const { config } = setup();
		const source = vi
			.fn<() => Promise<Messages>>()
			.mockImplementationOnce(() => {
				throw new Error("No URL");
			})
			.mockResolvedValueOnce(fr);
		const i18n = createI18n({ config, messages: { en, fr: source } });
		await i18n.setLocale("fr");
		expect(i18n.locale).toBe("en");

		await i18n.setLocale("fr");
		expect(i18n.locale).toBe("fr");
	});

	it("of a language it falls back to stops the change too", async () => {
		const { config, onError } = setup();
		const i18n = createI18n({
			config,
			messages: {
				en,
				fr: () => Promise.reject(new Error("offline")),
				ca: async () => ({}),
			},
		});
		await i18n.setLocale("ca");

		expect(i18n.locale).toBe("en");
		expect(onError).toHaveBeenCalledOnce();
	});

	it("keeps a new locale chosen inside the error handler", async () => {
		const { config, onError } = setup();
		const app = createI18n({
			config,
			messages: { en, de, fr: () => Promise.reject(new Error("offline")) },
		});
		const slow = download(de);
		const cart = createCatalog({ config, messages: { en, de: slow.source } });
		await app.addBundles({ cart });
		onError.mockImplementationOnce(() => {
			void app.setLocale("de");
		});
		await app.setLocale("fr");
		expect(app.pending).toBe("de");
		slow.finish();
		await app.setLocale("de");
		expect(app.locale).toBe("de");
	});

	it("is not reported when the reader already chose another language", async () => {
		const { config, onError } = setup();
		const french = download(fr);
		const i18n = createI18n({
			config,
			messages: { en, fr: french.source, de },
		});
		const first = i18n.setLocale("fr");
		// Let the French loader start so this exercises an in-flight failure.
		await Promise.resolve();
		await i18n.setLocale("de");
		french.fail();
		await first;

		expect(i18n.locale).toBe("de");
		expect(onError).not.toHaveBeenCalled();
	});

	it("includes a source that throws, or gives something else than messages", async () => {
		const { config, onError } = setup();
		const i18n = createI18n({
			config,
			messages: {
				en,
				fr: () => {
					throw new Error("broken");
				},
				de: async () => "<html>" as never,
			},
		});
		await i18n.setLocale("fr");
		await i18n.setLocale("de");

		expect(onError).toHaveBeenCalledTimes(2);
		expect(i18n.locale).toBe("en");
	});
});

describe("starting in a language that is not there yet", () => {
	it("downloads it at once, and setLocale waits for it", async () => {
		const { config } = setup();
		const source = vi.fn<() => Promise<Messages>>(async () => fr);
		const i18n = createI18n({
			config,
			locale: "fr",
			messages: { en, fr: source },
		});

		expect(i18n).toMatchObject({ locale: "fr", pending: "fr" });

		await i18n.setLocale("fr");

		expect(source).toHaveBeenCalledOnce();
		expect(i18n.pending).toBeUndefined();
		expect(i18n.t("hello")).toBe("Bonjour");
	});

	it("does not report texts that are only late", async () => {
		const { config, onError } = setup();
		const i18n = createI18n({ config, messages: { en: async () => en } });

		expect(i18n.t("hello")).toBe("hello");

		await i18n.setLocale("en");

		expect(i18n.t("hello")).toBe("Hello");
		expect(onError).not.toHaveBeenCalled();
	});

	it("stays in that language when the download fails, with the texts there are", async () => {
		const { config, onError } = setup();
		const i18n = createI18n({
			config,
			locale: "fr",
			messages: { en, fr: () => Promise.reject(new Error("offline")) },
		});
		await i18n.setLocale("fr");

		expect(i18n).toMatchObject({
			locale: "fr",
			pending: undefined,
		});
		expect(i18n.t("hello")).toBe("Hello");
		expect(onError).toHaveBeenCalledOnce();
	});
});

describe("snapshots, for adapters", () => {
	it("stay the same object until something changes, and never change themselves", () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr } });
		const before = i18n.getSnapshot();

		expect(i18n.getSnapshot()).toBe(before);

		void i18n.setLocale("fr");

		expect(i18n.getSnapshot()).not.toBe(before);
		expect(before.locale).toBe("en");
		expect(before.t("hello")).toBe("Hello");
	});

	it("keep the same t while another language is on its way", () => {
		const { config } = setup();
		const french = download(fr);
		const i18n = createI18n({ config, messages: { en, fr: french.source } });
		const { t } = i18n.getSnapshot();
		void i18n.setLocale("fr");

		expect(i18n.getSnapshot().t).toBe(t);
	});
});

describe("sharing a catalog", () => {
	it("keeps pending changes independent while sharing a download with a fixed reader", async () => {
		const { config } = setup();
		const french = download(fr);
		const source = vi.fn<() => Promise<Messages>>(french.source);
		const catalog = createCatalog({ config, messages: { en, fr: source, de } });
		const first = createI18n({ catalog });
		const second = createI18n({ catalog, locale: "de" });

		const change = first.setLocale("fr");
		expect(second.pending).toBeUndefined();
		const other = second.setLocale("fr");
		const reader = catalog.forLocale("ca");
		await first.setLocale("en");
		expect(second.pending).toBe("fr");

		french.finish();
		await Promise.all([change, other]);
		expect(source).toHaveBeenCalledOnce();
		expect([first.t("hello"), second.t("hello")]).toStrictEqual([
			"Hello",
			"Bonjour",
		]);
		const fixed = await reader;
		expect(fixed.t("hello")).toBe("Bonjour");
	});

	it("starts synchronously from a warm catalog and notifies only the instance that changes", async () => {
		const { config } = setup();
		const catalog = createCatalog({
			config,
			messages: { en, fr: async () => fr },
		});
		const first = createI18n({ catalog });
		const listener = vi.fn<() => void>();
		first.subscribe(listener);
		await catalog.forLocale("fr");
		const second = createI18n({ catalog, locale: "fr-BE" });
		expect(second.pending).toBeUndefined();
		expect(second.t("hello")).toBe("Bonjour");
		await second.setLocale("en");
		expect(listener).not.toHaveBeenCalled();
		await first.setLocale("fr");
		expect(listener).toHaveBeenCalledOnce();
	});

	it("refreshes active and fallback bundles loaded by another reader only on reselect", async () => {
		const { config } = setup();
		let version = 0;
		const shared = createCatalog({
			config,
			messages: {
				en,
				fr: async () => {
					version += 1;
					return { hello: String(version) };
				},
			},
		});
		const app = createI18n({
			catalog: createCatalog({ config, bundles: { shared } }),
		});
		await app.setLocale("ca");
		const previous = app.getSnapshot();
		shared.invalidate("fr");
		await shared.forLocale("fr");
		expect(app.getSnapshot()).toBe(previous);
		await app.setLocale("ca");
		expect(previous.t("shared.hello")).toBe("1");
		expect(app.t("shared.hello")).toBe("2");
		const latest = app.getSnapshot();
		await app.setLocale("ca");
		expect(app.getSnapshot()).toBe(latest);
	});

	it("refreshes a failed initial snapshot when another reader retries", async () => {
		const { config } = setup();
		const source = vi
			.fn<() => Promise<Messages>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(fr);
		const catalog = createCatalog({ config, messages: { en, fr: source } });
		const first = createI18n({ catalog, locale: "fr" });
		await first.setLocale("fr");
		expect(first.t("hello")).toBe("Hello");
		await catalog.forLocale("fr");
		await first.setLocale("fr");
		expect(first.t("hello")).toBe("Bonjour");
		expect(source).toHaveBeenCalledTimes(2);
	});
});

describe("the time zone of the reader", () => {
	const at = new Date("2026-03-01T23:30:00Z");
	const messages = { en: { day: "{at, date, long}" } };

	function start(timeZone?: string) {
		const { config, onError } = setup();
		const i18n = createI18n({ config, messages, timeZone });
		return { i18n, onError };
	}

	it("is used by the texts", () => {
		const { i18n } = start("Asia/Tokyo");

		expect(i18n.timeZone).toBe("Asia/Tokyo");
		expect(i18n.t("day", { at })).toBe("March 2, 2026");
	});

	it("can be changed, and listeners are told", () => {
		const { i18n } = start("Asia/Tokyo");
		const listener = vi.fn<() => void>();
		i18n.subscribe(listener);

		i18n.setTimeZone("America/New_York");

		expect(i18n.timeZone).toBe("America/New_York");
		expect(i18n.t("day", { at })).toBe("March 1, 2026");
		expect(listener).toHaveBeenCalledOnce();

		i18n.setTimeZone("America/New_York");

		expect(listener).toHaveBeenCalledOnce();
	});

	it("stays when the language changes", async () => {
		const { config } = setup();
		const i18n = createI18n({ config, messages: { en, fr } });
		i18n.setTimeZone("Asia/Tokyo");

		await i18n.setLocale("fr");

		expect(i18n.timeZone).toBe("Asia/Tokyo");
	});

	it("is the one of the config when it is wrong, which is reported", () => {
		const { i18n, onError } = start();

		i18n.setTimeZone("Nope/Zone");

		expect(i18n.timeZone).toBeUndefined();
		expect(onError).toHaveBeenCalledOnce();
	});
});

describe("adding bundles", () => {
	it("publishes once per instance and leaves shared catalogs alone", async () => {
		const { config } = setup();
		const catalog = createCatalog({ config, messages: { en, fr } });
		const checkout = createCatalog({
			config,
			messages: { en, fr: async () => fr },
		});
		const app = createI18n({ catalog });
		const other = createI18n({ catalog });
		const before = other.getSnapshot();
		const listener = vi.fn<() => void>();
		app.subscribe(listener);
		const page = await app.addBundles({ checkout });
		await app.addBundles({ checkout });
		expect(page).toBe(app);
		expect(listener).toHaveBeenCalledOnce();
		await app.setLocale("fr");
		expect(page.t("checkout.hello")).toBe("Bonjour");
		expect(other.getSnapshot()).toBe(before);
		expect(catalog.forLocale("fr").messages.fr).toBe(fr);
	});

	it("loads only the current page's features and shares downloads across visits", async () => {
		const { config } = setup();
		const loadCommon = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const loadCart = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const common = createCatalog({ config, messages: { en, fr: loadCommon } });
		const cart = createCatalog({ config, messages: { en, fr: loadCart } });
		const checkout = createCatalog({ config, bundles: { common, cart } });
		const home = createI18n({
			catalog: createCatalog({ config, bundles: { common } }),
		});
		await home.setLocale("fr");
		expect(loadCart).not.toHaveBeenCalled();

		const visit = createI18n({ catalog: checkout });
		await visit.setLocale("fr");
		const returning = createI18n({ catalog: checkout, locale: "fr" });
		expect(returning.t("cart.hello")).toBe("Bonjour");
		expect(loadCommon).toHaveBeenCalledOnce();
		expect(loadCart).toHaveBeenCalledOnce();
	});

	it("keeps additions across switches without attaching them to a shared base", async () => {
		const { config } = setup();
		const base = createCatalog({ config, messages: { en, fr } });
		const loadCart = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const cart = createCatalog({ config, messages: { en, fr: loadCart } });
		const first = createI18n({ catalog: base });
		const extended = await first.addBundles({ cart });
		const other = createI18n({ catalog: base });
		await other.setLocale("fr");
		expect(loadCart).not.toHaveBeenCalled();

		await first.setLocale("fr");
		expect(extended.t("cart.hello")).toBe("Bonjour");
		await first.setLocale("en");
		expect(extended.t("cart.hello")).toBe("Hello");
		expect(loadCart).toHaveBeenCalledOnce();
	});

	it("rechecks the active language after a slow addition", async () => {
		const { config } = setup();
		const slow = download(en);
		const cart = createCatalog({
			config,
			messages: {
				en: async () => {
					await slow.source();
					return en;
				},
				fr: async () => fr,
			},
		});
		const app = createI18n({ config, messages: { en, fr } });
		const adding = app.addBundles({ cart });
		await app.setLocale("fr");
		slow.finish();
		const page = await adding;
		expect(page.locale).toBe("fr");
		expect(page.t("cart.hello")).toBe("Bonjour");
	});

	it("keeps the latest time zone and other additions during a bundle download", async () => {
		const { config } = setup();
		const slow = download(en);
		const cart = createCatalog({ config, messages: { en: slow.source } });
		const account = createCatalog({ config, messages: { en } });
		const app = createI18n({ config, messages: { en } });
		const adding = app.addBundles({ cart });
		app.setTimeZone("Europe/Paris");
		const page = await app.addBundles({ account });
		slow.finish();
		await adding;
		expect(page.timeZone).toBe("Europe/Paris");
		expect(page.t("account.hello")).toBe("Hello");
		expect(page.locale).toBe("en");
	});

	it("does not wait for a cancelled language switch", async () => {
		const { config } = setup();
		const slow = download(fr);
		const cart = createCatalog({ config, messages: { en, fr } });
		const app = createI18n({ config, messages: { en, fr: slow.source } });
		const switching = app.setLocale("fr");
		const adding = app.addBundles({ cart });
		await app.setLocale("en");
		const page = await adding;
		expect(page.t("cart.hello")).toBe("Hello");
		slow.finish();
		await switching;
		expect(page.locale).toBe("en");
	});

	it("ignores a stale feature download after switching away", async () => {
		const { config } = setup();
		const slow = download(fr);
		const cart = createCatalog({ config, messages: { en, fr: slow.source } });
		const app = createI18n({ config, locale: "fr", messages: { en, fr } });
		const adding = app.addBundles({ cart });
		await app.setLocale("en");
		const page = await adding;
		expect(page.t("cart.hello")).toBe("Hello");
		slow.fail();
		await expect(app.setLocale("en")).resolves.toBeUndefined();
	});

	it("publishes one snapshot when two routes add the same lazy bundle", async () => {
		const { config } = setup();
		const source = vi.fn<() => Promise<typeof en>>(async () => en);
		const cart = createCatalog({ config, messages: { en: source } });
		const app = createI18n({ config, messages: { en } });
		const listener = vi.fn<() => void>();
		app.subscribe(listener);
		const [one, two] = await Promise.all([
			app.addBundles({ cart }),
			app.addBundles({ cart }),
		]);
		expect(source).toHaveBeenCalledOnce();
		expect(listener).toHaveBeenCalledOnce();
		expect(one).toBe(two);
		expect(one.t("cart.hello")).toBe("Hello");
	});

	it("keeps concurrent additions made during a locale switch", async () => {
		const { config } = setup();
		const slow = download(fr);
		const cart = createCatalog({ config, messages: { en, fr } });
		const app = createI18n({ config, messages: { en, fr: slow.source } });
		const switching = app.setLocale("fr");
		const first = app.addBundles({ cart });
		const second = app.addBundles({ other: cart });
		slow.finish();
		await switching;
		const one = await first;
		expect(one.t("cart.hello")).toBe("Bonjour");
		const two = await second;
		expect(two.t("other.hello")).toBe("Bonjour");
	});

	it("rejects a failed group atomically and allows retry", async () => {
		const { config } = setup();
		const retry = vi
			.fn<() => Promise<typeof en>>(async () => en)
			.mockRejectedValueOnce(new Error("offline"));
		const cart = createCatalog({ config, messages: { en: retry } });
		const user = createCatalog({ config, messages: { en } });
		const app = createI18n({ config, messages: { en } });
		const before = app.getSnapshot();
		await expect(app.addBundles({ user, cart })).rejects.toMatchObject({
			code: "LOAD_FAILED",
		});
		expect(app.getSnapshot()).toBe(before);
		const page = await app.addBundles({ user, cart });
		expect(page.t("cart.hello")).toBe("Hello");
	});

	it("rejects a conflicting batch even if its download never finishes", async () => {
		const { config } = setup();
		const slow = download(en);
		const app = createI18n({ config, messages: { en } });
		const cart = createCatalog({ config, messages: { en } });
		const delayed = createCatalog({ config, messages: { en: slow.source } });
		const adding = app.addBundles({ account: cart, cart: delayed });
		const page = await app.addBundles({ cart });
		const before = page.getSnapshot();

		await expect(adding).rejects.toMatchObject({ code: "DUPLICATE_BUNDLE" });
		slow.finish();
		expect(page.getSnapshot()).toBe(before);
		// A rejected batch must leave its uncontested names available to other routes.
		const next = await page.addBundles({ account: delayed });
		expect(next.t("cart.hello")).toBe("Hello");
	});

	it("rejects a known conflict before starting any downloads in the batch", async () => {
		const { config } = setup();
		const source = vi.fn<() => Promise<typeof en>>(async () => en);
		const cart = createCatalog({ config, messages: { en: source } });
		const app = createI18n({ config, messages: { en } });
		await expect(app.addBundles({ cart, hello: cart })).rejects.toMatchObject({
			code: "DUPLICATE_BUNDLE",
		});
		expect(source).not.toHaveBeenCalled();
	});

	it("does not block repeat registration on an unrelated switch", async () => {
		const { config } = setup();
		const slow = download(fr);
		const app = createI18n({ config, messages: { en, fr: slow.source } });
		const cart = createCatalog({ config, messages: { en } });
		await app.addBundles({ cart });
		const switching = app.setLocale("fr");
		const before = app.getSnapshot();
		await app.addBundles({ cart });
		expect(app.getSnapshot()).toBe(before);
		slow.finish();
		await switching;
		expect(app.locale).toBe("fr");
	});

	it("rejects replacements for existing messages and bundles", async () => {
		const { config } = setup();
		const cart = createCatalog({ config, messages: { en } });
		const app = createI18n({ config, messages: { en } });
		await expect(app.addBundles({ hello: cart })).rejects.toMatchObject({
			code: "DUPLICATE_BUNDLE",
		});
		await app.addBundles({ cart });
		await expect(
			app.addBundles({ cart: createCatalog({ config, messages: { fr } }) }),
		).rejects.toMatchObject({ code: "DUPLICATE_BUNDLE" });
	});
});

describe("namespace ownership", () => {
	it("reserves composed names before their first download", async () => {
		const { config } = setup();
		const cart = createCatalog({ config, messages: { en: async () => en } });
		expect(() =>
			createCatalog({ config, bundles: { cart, "cart.pay": cart } }),
		).toThrow("DUPLICATE_BUNDLE");
		const catalog = createCatalog({ config, bundles: { cart } });
		const app = createI18n({ catalog, locale: "de" });
		await expect(app.addBundles({ cart })).rejects.toMatchObject({
			code: "DUPLICATE_BUNDLE",
		});
	});

	it("rechecks after the initial download", async () => {
		const { config } = setup();
		const initial = download({ cart: "Existing" });
		const app = createI18n({ config, messages: { en: initial.source } });
		const cart = createCatalog({ config, messages: { en } });
		const adding = app.addBundles({ cart });
		initial.finish();
		await expect(adding).rejects.toMatchObject({ code: "DUPLICATE_BUNDLE" });
	});

	it.each<Messages>([{ cart: { old: "Panier" } }, { "cart.pay": "Payer" }])(
		"checks all loaded languages before starting a mixed batch with %o",
		async (other) => {
			const { config } = setup();
			const load = vi.fn<() => Promise<typeof en>>(async () => en);
			const cart = createCatalog({ config, messages: { en: load } });
			const app = createI18n({ config, messages: { en, fr: other } });
			const before = app.getSnapshot();
			await expect(app.addBundles({ extra: cart, cart })).rejects.toMatchObject(
				{ code: "DUPLICATE_BUNDLE" },
			);
			expect(load).not.toHaveBeenCalled();
			expect(app.getSnapshot()).toBe(before);
		},
	);

	it("rejects overlapping bundle paths but allows unrelated names", async () => {
		const { config } = setup();
		const app = createI18n({ config, messages: { en } });
		const cart = createCatalog({ config, messages: { en } });
		await expect(
			app.addBundles({ cart, "cart.items": cart }),
		).rejects.toMatchObject({ code: "DUPLICATE_BUNDLE" });
		await app.addBundles({ cart, carts: cart });
		await expect(app.addBundles({ "cart.items": cart })).rejects.toMatchObject({
			code: "DUPLICATE_BUNDLE",
		});
	});

	it("keeps the active snapshot when a lazy fallback claims a bundle name", async () => {
		const { config, onError } = setup();
		const source = vi.fn<() => Promise<Messages>>(async () => ({
			"cart.old": "Ancien",
		}));
		const catalog = createCatalog({ config, messages: { en, fr: source } });
		const app = createI18n({ catalog });
		const cart = createCatalog({ config, messages: { en, fr } });
		const page = await app.addBundles({ cart });
		expect(source).not.toHaveBeenCalled();
		const before = page.t;
		await page.setLocale("ca");
		await page.setLocale("fr");
		expect([page.pending, page.locale]).toStrictEqual([undefined, "en"]);
		expect(page.t).toBe(before);
		expect(onError).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({ code: "DUPLICATE_BUNDLE" }),
			expect.objectContaining({ locale: "fr" }),
		);
		source.mockResolvedValue(fr);
		catalog.invalidate("fr");
		await page.setLocale("fr");
		expect(page.t("cart.hello")).toBe("Bonjour");
	});

	it("retains the last usable translation after a same-language refresh conflicts", async () => {
		const { config, onError } = setup();
		const source = vi
			.fn<() => Promise<Messages>>()
			.mockResolvedValueOnce(en)
			.mockResolvedValue({ cart: { other: "Other" } });
		const catalog = createCatalog({ config, messages: { en: source } });
		const app = createI18n({ catalog });
		const cart = createCatalog({ config, messages: { en } });
		const page = await app.addBundles({ cart });
		catalog.invalidate("en");
		await page.setLocale("en");
		page.setTimeZone("UTC");
		expect(page.t("cart.hello")).toBe("Hello");
		expect(onError.mock.calls[0]?.[0].code).toBe("DUPLICATE_BUNDLE");
	});
});

describe("catalog compatibility", () => {
	it("rejects invalid namespace metadata before reading a catalog", () => {
		const { config } = setup();
		const catalog = createCatalog({ config, messages: { en } });
		const foreign = { ...catalog };
		Reflect.set(foreign, catalogStore, {
			...catalog[catalogStore],
			names: [42],
		});
		expect(() => createI18n({ catalog: foreign })).toThrow(
			"incompatible catalog",
		);
	});

	it("rejects incompatible stores at every catalog boundary", async () => {
		const { config } = setup();
		const cart = createCatalog({ config, messages: { en } });
		const foreign = { ...cart };
		Reflect.set(foreign, catalogStore, { has: true });
		const app = createI18n({ config, messages: { en } });
		expect(() => createI18n({ catalog: foreign })).toThrow("INVALID_VALUE");
		expect(() => createCatalog({ config, bundles: { foreign } })).toThrow(
			"INVALID_VALUE",
		);
		await expect(app.addBundles({ foreign })).rejects.toMatchObject({
			code: "INVALID_VALUE",
		});
	});
});

describe("registration during invalidation", () => {
	it("publishes only the replacement download and keeps the same instance", async () => {
		const { config } = setup();
		const stale = download({ hello: "Old" });
		const source = vi
			.fn<() => Promise<typeof fr>>()
			.mockImplementationOnce(async () => {
				await stale.source();
				return { hello: "Old" };
			})
			.mockResolvedValue(fr);
		const cart = createCatalog({ config, messages: { en: source } });
		const app = createI18n({ config, messages: { en } });
		const listener = vi.fn<() => void>();
		app.subscribe(listener);
		const pending = app.addBundles({ cart });
		cart.invalidate("en");
		stale.finish();
		const page = await pending;
		expect(page).toBe(app);
		expect(page.t("cart.hello")).toBe("Bonjour");
		expect(listener).toHaveBeenCalledOnce();
		expect(source).toHaveBeenCalledTimes(2);
	});
});

describe("published messages", () => {
	it("keeps the active translator when a failed switch refreshes a shared fallback", async () => {
		const { config, onError } = setup();
		const failing = download(fr);
		const source = vi
			.fn<() => Promise<typeof en>>()
			.mockResolvedValueOnce(en)
			.mockResolvedValue({ ...en, hello: "New" });
		const catalog = createCatalog({
			config,
			messages: { en: source, fr: failing.source },
		});
		const app = createI18n({ catalog });
		await app.setLocale("en");
		const previous = app.t;
		catalog.invalidate("en");
		const switching = app.setLocale("fr");
		await catalog.forLocale("en");
		failing.fail();
		await switching;
		expect(app.pending).toBeUndefined();
		expect(app.t).toBe(previous);
		expect(app.t("hello")).toBe("Hello");
		expect(onError).toHaveBeenCalledOnce();
		await app.setLocale("en");
		expect(app.t("hello")).toBe("New");
	});

	it("keeps the resolved tree across time zone changes even after a shared refresh", async () => {
		const { config } = setup();
		const source = vi
			.fn<() => Promise<typeof fr>>()
			.mockResolvedValueOnce(fr)
			.mockResolvedValue({ hello: "Salut" });
		const catalog = createCatalog({ config, messages: { en, fr: source } });
		const app = createI18n({ catalog });
		await app.setLocale("fr");
		const previous = app.getSnapshot().messages;
		catalog.invalidate("fr");
		const reader = await catalog.forLocale("fr");
		app.setTimeZone("Europe/Paris");
		expect(app.getSnapshot().messages).toBe(previous);
		expect(app.t("hello")).toBe("Bonjour");
		expect(reader.messages.fr).toStrictEqual({ hello: "Salut" });
		await app.setLocale("fr");
		expect(app.t("hello")).toBe("Salut");
	});
});

describe("locale changes during other updates", () => {
	it("keeps a language selected by the time zone error hook", async () => {
		const { config, onError } = setup();
		const app = createI18n({
			config,
			messages: { en, fr },
			timeZone: "Europe/Paris",
		});
		let change: Promise<void> | undefined;
		onError.mockImplementationOnce(() => {
			change = app.setLocale("fr");
		});
		app.setTimeZone("Invalid/Zone");
		await change;
		expect(app.locale).toBe("fr");
		expect(app.timeZone).toBe(config.timeZone);
		expect(app.t("hello")).toBe("Bonjour");
	});

	it("registers bundles for the active language after a failed switch", async () => {
		const { config } = setup();
		const failing = download(fr);
		const app = createI18n({ config, messages: { en, fr: failing.source } });
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const cart = createCatalog({ config, messages: { en, fr: french } });
		const switching = app.setLocale("fr");
		const adding = app.addBundles({ cart });
		await Promise.resolve();
		failing.fail();
		await switching;
		const page = await adding;
		expect(page.locale).toBe("en");
		expect(page.t("cart.hello")).toBe("Hello");
		expect(french).not.toHaveBeenCalled();
	});
});
