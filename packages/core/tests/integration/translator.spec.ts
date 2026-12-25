import { describe, expect, expectTypeOf, it, vi } from "vitest";

import {
	createTranslator,
	defineConfig,
	type Messages,
	type Translate,
} from "../../src/index.ts";

const onError = vi.fn<() => void>();
const config = defineConfig({
	locales: ["en", "es", "ca"],
	defaultLocale: "en",
	fallback: { ca: ["es"] },
	timeZone: "UTC",
	formats: {
		number: {
			money: { style: "currency", currency: "EUR" },
			bytes: (value, { locale }) => `${value} B (${locale})`,
		},
		date: { medium: { dateStyle: "long" } },
	},
	onError,
	onMissing: ({ key }) => `[${key}]`,
});
const messages = {
	en: {
		title: "Shop",
		cart: { items: "{n, plural, =0 {Empty} one {# item} other {# items}}" },
		price: "Only {price, number, money}",
		size: "{size, number, bytes}",
		due: "Due {day, date}",
		help: "Help",
	},
	es: {
		title: "Tienda",
		cart: { items: "{n, plural, one {# cosa} other {# cosas}}" },
	},
	ca: { title: "Botiga" },
};

describe(createTranslator, () => {
	const t = createTranslator({ config, locale: "en", messages });

	it("writes texts, plurals and the styles of the app", () => {
		expect(t("title")).toBe("Shop");
		expect(t("cart.items", { n: 0 })).toBe("Empty");
		expect(t("cart.items", { n: 1200 })).toBe("1,200 items");
		expect(t("price", { price: 5 })).toBe("Only €5.00");
		expect(t("size", { size: 3 })).toBe("3 B (en)");
	});

	it("lets the app replace a built-in style", () => {
		expect(t("due", { day: Date.UTC(2026, 0, 5) })).toBe("Due January 5, 2026");
	});

	it("fills gaps from the fallbacks, each in its own language", () => {
		const catalan = createTranslator({ config, locale: "ca-ES", messages });

		expect(catalan("title")).toBe("Botiga");
		expect(catalan("cart.items", { n: 1 })).toBe("1 cosa");
		expect(catalan("help")).toBe("Help");
	});

	it("uses the default locale for one the app does not have", () => {
		const german = createTranslator({ config, locale: "de", messages });

		expect(german("title")).toBe("Shop");
	});

	it("works when only some locales are loaded", () => {
		const spanish = createTranslator({
			config,
			locale: "es",
			messages: { es: messages.es },
		});

		expect(spanish("title")).toBe("Tienda");
		expect(spanish("help")).toBe("[help]");
	});

	it("never throws, it shows what the app chose and reports", () => {
		onError.mockClear();

		expect(t("cart.items")).toBe("[cart.items]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ code: "MISSING_VALUE" }),
			{ key: "cart.items", locale: "en" },
		);
	});

	it("builds formats once for a config, however many requests there are", () => {
		const own = defineConfig({ locales: ["en"], defaultLocale: "en" });
		const build = vi.spyOn(Intl, "NumberFormat");
		for (let request = 0; request < 3; request += 1) {
			createTranslator({
				config: own,
				locale: "en",
				messages: { en: { n: "{n, number}" } },
			})("n", { n: request });
		}
		const built = build.mock.calls.length;
		build.mockRestore();

		expect(built).toBe(1);
	});
});

const link = (children: readonly (string | URL)[]) =>
	new URL(`https://example.com/${children.length}`);
const strong = (children: readonly string[]) =>
	`<strong>${children.join("")}</strong>`;

describe("rich text", () => {
	const rich = {
		en: {
			terms: "Read <link>the <b>terms</b></link>, {name}",
			html: "<b>{name}</b>",
			left: "{n, plural, one {<b>#</b> item} other {<b>#</b> items}} left",
		},
	};
	const t = createTranslator({ config, locale: "en", messages: rich });

	it("gives parts that any framework can use", () => {
		expect(
			t.rich("terms", {
				name: "Sam",
				link,
				b: () => new URL("https://b.example"),
			}),
		).toStrictEqual(["Read ", new URL("https://example.com/2"), ", Sam"]);
	});

	it("can also make text, such as HTML", () => {
		expect(t.rich("left", { n: 1200, b: strong }).join("")).toBe(
			"<strong>1,200</strong> items left",
		);
	});

	it("leaves tags as they are in plain text", () => {
		expect(t("html", { name: "Sam" })).toBe("<b>Sam</b>");
	});
});

describe("groups", () => {
	const t = createTranslator({
		config,
		locale: "en",
		messages,
		namespace: "cart",
	});

	it("shortens the keys", () => {
		expect(t("items", { n: 1 })).toBe("1 item");
		expect(t.has("items")).toBeTruthy();
		expect(t.has("title")).toBeFalsy();
	});

	it("types the keys and the name of the group", () => {
		expectTypeOf(t).toEqualTypeOf<Translate<"items">>();

		// @ts-expect-error "basket" is not a group
		createTranslator({ config, locale: "en", messages, namespace: "basket" });
		// @ts-expect-error "title" is a text, not a group
		createTranslator({ config, locale: "en", messages, namespace: "title" });
	});

	it("reaches a group inside a group", () => {
		const deep = createTranslator({
			config,
			locale: "en",
			messages: { en: { a: { b: { c: "C" } } } },
			namespace: "a.b",
		});

		expectTypeOf(deep).toEqualTypeOf<Translate<"c">>();
		expect(deep("c")).toBe("C");
	});
});

describe("has", () => {
	it("narrows any string to a key", () => {
		const t = createTranslator({ config, locale: "en", messages });
		const key = ["title", "nope"].join(".").slice(0, 5);

		expect(t.has(key) ? t(key) : "none").toBe("Shop");
	});
});

describe("typed keys", () => {
	it("come from the default locale", () => {
		const t = createTranslator({
			config,
			locale: "ca",
			messages: { en: { a: "", b: { c: "" } }, ca: { a: "" } },
		});

		expectTypeOf(t).toEqualTypeOf<Translate<"a" | "b.c">>();
	});

	it("are any string when the texts are not known in advance", () => {
		const loaded: { en: Messages } = { en: {} };

		expectTypeOf(
			createTranslator({ config, locale: "en", messages: loaded }),
		).toEqualTypeOf<Translate>();
		expectTypeOf(
			createTranslator({ config, locale: "es", messages: { es: { a: "" } } }),
		).toEqualTypeOf<Translate>();
	});
});
