import { expect, it } from "tstyche";

import {
	createTranslator,
	translateIn,
	createCatalog,
	defineConfig,
	type Messages,
	type Translate,
} from "../../index.ts";
import { createI18n } from "../../state/index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const en = {
	title: "Shop",
	notice: "{kind, select, named {Hi {name}} other {Hi}}",
	shared: "{n, plural, one {{user}} other {{user} <b>{price, number}</b>}}",
	hello: "Hello { name }",
	amount: "{price, number, integer}",
	meeting: "{start, date, long} at {start, time, short}",
	count: "{count, plural, offset:1 =0 {None} one {One} other {# for {name}}}",
	cart: { rank: "{n, selectordinal, one {#st} other {#th}}" },
	"flat.key": "{value}",
	"account.menu": { label: "Hi {first}" },
	"cart.rank": "{wrong}",
	escaped: "2 < 3 and '<b>' {x}",

	choice:
		"{role, select, staff {{count,plural,one {One} other {#}}} other {Guest}} by {user}",
	quoted: "Don't show '{fake}' or ''{real}''",
	link: "Read <link>{title}</link><br/>",
} as const;
const messages = { en, fr: { hello: "Bonjour {name}" } };
const t = createTranslator({ config, locale: "fr", messages });

it("requires the values of just the selected message", () => {
	expect(t).type.toBeCallableWith("title");
	expect(t).type.toBeCallableWith("hello", { name: "Sam" });
	expect(t).type.not.toBeCallableWith("hello");
	expect(t).type.not.toBeCallableWith("hello", { typo: "Sam" });
	expect(t).type.not.toBeCallableWith("flat.key");
	expect(t).type.toBeCallableWith("flat.key", { value: true });
});

it("checks number, date and time inputs", () => {
	expect(t).type.toBeCallableWith("amount", { price: 2n });
	expect(t).type.not.toBeCallableWith("amount", { price: "2" });
	expect(t).type.toBeCallableWith("meeting", { start: 0 });
	expect(t).type.toBeCallableWith("meeting", { start: new Date() });
	expect(t).type.not.toBeCallableWith("meeting", { start: 1n });
});

it("walks choice bodies without mistaking labels or text for arguments", () => {
	expect(t).type.toBeCallableWith("count", { count: 2, name: "Jo" });
	expect(t).type.not.toBeCallableWith("count", { count: false, name: "Jo" });
	expect(t).type.toBeCallableWith("count", { count: 2 });
	expect(t).type.toBeCallableWith("choice", {
		role: "staff",
		count: 2,
		user: "Jo",
	});
	expect(t).type.not.toBeCallableWith("choice", { role: "staff", count: 2 });
	expect(t).type.toBeCallableWith("choice", { role: "guest", user: "Jo" });
});

it("understands quoted braces and rich tags", () => {
	expect(t).type.toBeCallableWith("quoted", { real: 2 });
	expect(t).type.not.toBeCallableWith("quoted", { fake: 2 });
	expect(t).type.toBeCallableWith("link", { title: "Terms" });
	expect(t.rich).type.not.toBeCallableWith("link", { title: "Terms" });
	expect(t.rich).type.not.toBeCallableWith("link", {
		title: "Terms",
		link: "wrong",
		br: () => "",
	});
	expect(
		t.rich("link", {
			title: "Terms",
			link: () => ({ tag: "link" }),
			br: () => ({ tag: "br" }),
		}),
	).type.toBe<readonly (string | { tag: string })[]>();
});

it("uses the source of the namespace and infers inline messages", () => {
	const cart = createTranslator({
		config,
		locale: "en",
		messages,
		namespace: "cart",
	});
	expect(cart).type.toBeCallableWith("rank", { n: 2 });
	expect(cart).type.not.toBeCallableWith("rank", { n: false });
	const inline = createTranslator({
		config,
		locale: "en",
		messages: { en: { hi: "{name}" } },
	});
	expect(inline).type.not.toBeCallableWith("hi");
});

it("keeps arguments across lazy catalogs, state and snapshots", async () => {
	const catalog = createCatalog({
		config,
		messages: { en: async () => ({ default: en }) },
	});
	const tools = await catalog.forLocale("fr");
	const app = createI18n({ catalog });
	expect(tools.t).type.not.toBeCallableWith("hello");
	expect(app.t).type.not.toBeCallableWith("hello");
	expect(app.getSnapshot().t).type.not.toBeCallableWith("hello");
	expect(app.getSnapshot().t).type.toBeCallableWith("hello", { name: "Jo" });
});

it("leaves widened messages and unknown catalogs flexible", () => {
	const loaded: Messages = { hi: "{x}" };
	const dynamic = createTranslator({
		config,
		locale: "en",
		messages: { en: loaded },
	});
	expect(dynamic).type.toBeCallableWith("anything");
	expect(dynamic).type.toBeCallableWith("anything", { value: 1 });
	const json = { hello: "{name}" };
	const fromJson = createCatalog({ config, messages: { en: json } }).forLocale(
		"en",
	);
	expect(fromJson.t).type.toBeCallableWith("hello");
	expect(fromJson.t).type.not.toBeCallableWith("typo");
});

it("mirrors nested paths and dotted group names", () => {
	const menu = createTranslator({
		config,
		locale: "en",
		messages,
		namespace: "account.menu",
	});
	expect(menu).type.not.toBeCallableWith("label");
	expect(menu).type.toBeCallableWith("label", { first: "Jo" });
	expect(t).type.not.toBeCallableWith("cart.rank", { wrong: 2 });
	expect(t).type.toBeCallableWith("cart.rank", { n: 2 });
	expect(t.rich).type.toBeCallableWith("escaped", { x: 1 });
});

it("keeps a runtime-selected key flexible after a presence check", () => {
	const key = Object.keys(en)[0] ?? "";
	if (t.has(key)) expect(t(key)).type.toBe<string>();
});

it("keeps keys and arguments when scoping an existing translator", () => {
	const cart = translateIn(t, "cart");
	expect(cart).type.toBeCallableWith("rank", { n: 2 });
	expect(cart).type.not.toBeCallableWith("title");
	expect(cart).type.not.toBeCallableWith("rank");
	expect(cart).type.not.toBeCallableWith("rank", { n: "second" });
	expect(translateIn(t)).type.toBe<typeof t>();
	expect(translateIn(t, "account.menu")).type.not.toBeCallableWith("label");
	expect(translateIn<"name">(t, "dynamic")).type.not.toBeCallableWith("other");
});

it("checks scoped rich tags and still accepts runtime namespaces", () => {
	const page = createI18n({
		config,
		messages: { en: { page: { terms: "Read <link>this</link>" } } },
	});
	const scoped = translateIn(page.t, "page");
	expect(scoped.rich).type.not.toBeCallableWith("terms");
	expect(scoped.rich).type.toBeCallableWith("terms", { link: () => "link" });
	const group = String("page");
	expect(translateIn(page.t, group)).type.toBeCallableWith("dynamic");
});

it("requires shared inputs but allows unused branch inputs to be omitted", () => {
	expect(t).type.toBeCallableWith("notice", { kind: "anonymous" });
	expect(t).type.not.toBeCallableWith("notice", { name: "Jo" });
	expect(t).type.not.toBeCallableWith("choice", {
		role: "staff",
		user: "Jo",
		count: "two",
	});
	expect(t.rich).type.toBeCallableWith("shared", { n: 1, user: "Jo" });
	expect(t.rich).type.not.toBeCallableWith("shared", { n: 1 });
	expect(t.rich).type.not.toBeCallableWith("shared", {
		n: 2,
		user: "Jo",
		price: "two",
	});
});

it("skips literal prefixes without skipping quotes, nested keys or rich tags", () => {
	const labels = createTranslator({
		config,
		locale: "en",
		messages: {
			en: {
				plain: "A long plain label",
				quoted: "A label with '{literal}' and {value}",
				rich: "A label with <icon/> and {value}",
				nested: { key: "A label with {n, number}" },
			},
		},
	});
	expect(labels).type.toBeCallableWith("plain");
	expect(labels).type.toBeCallableWith("quoted", { value: 1 });
	expect(labels.rich).type.not.toBeCallableWith("rich", { value: 1 });
	expect(labels).type.not.toBeCallableWith("nested.key", { n: "1" });
});

declare const byKey: Translate<"cart.title" | "cart.total.label" | "other">;

it("keeps relative keys when only the key union is known", () => {
	const cart = translateIn(byKey, "cart");
	expect(cart).type.toBeCallableWith("title");
	expect(cart.raw).type.toBeCallableWith("total.label");
	expect(cart).type.not.toBeCallableWith("other");
	expect(cart.raw).type.not.toBeCallableWith("cart.title");
	expect(cart.rich).type.not.toBeCallableWith("missing");
	expect(translateIn(byKey, String("cart"))).type.toBeCallableWith("dynamic");
});
