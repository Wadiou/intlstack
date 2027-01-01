import { defineConfig } from "intlstack";
import { describe, it, expect } from "vitest";

import { defineRouting } from "./define-routing.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const pathnames = { "/about": { fr: "/à-propos" } };
const alternate = (hrefLang: string, href: string) => ({
	rel: "alternate",
	hrefLang,
	href,
});
describe("alternate links", () => {
	it("returns the same links from every translation and keeps the query without the fragment", () => {
		const routing = defineRouting({
			config,
			pathnames,
			prefixes: { fr: "france" },
		});
		const en = "https://example.org:8080/about/42?p=2";
		const fr = "https://example.org:8080/france/%C3%A0-propos/42?p=2";
		const expected = [
			alternate("en", en),
			alternate("fr", fr),
			alternate("x-default", en),
		];
		expect(routing.alternateLinks(en)).toStrictEqual(expected);
		const url = new URL(`${fr}#reviews`);
		expect(routing.alternateLinks(url)).toStrictEqual(expected);
		expect(url.hash).toBe("#reviews");
	});

	it("uses an unprefixed default-language path for language detection", () => {
		const routing = defineRouting({
			config,
			prefix: "always",
			pathnames: { "/about": { en: "/about-us", fr: "/a-propos" } },
		});
		expect(
			routing.alternateLinks("https://example.org/fr/a-propos"),
		).toStrictEqual([
			alternate("en", "https://example.org/en/about-us"),
			alternate("fr", "https://example.org/fr/a-propos"),
			alternate("x-default", "https://example.org/about-us"),
		]);
	});

	it("keeps the framework base and uses the exported default page on static sites", () => {
		const routing = defineRouting({
			config,
			prefix: "always",
			pathnames,
			ignore: ["/api"],
		});
		const options = { basePath: "/shop/", xDefault: "defaultLocale" } as const;
		const en = "https://example.org/shop/en/about?p=2";
		const fr = "https://example.org/shop/fr/%C3%A0-propos?p=2";
		const links = [
			alternate("en", en),
			alternate("fr", fr),
			alternate("x-default", en),
		];
		expect(routing.alternateLinks(fr, options)).toStrictEqual(links);
		expect(routing.alternateLinks(en, options)).toStrictEqual(links);
		expect(
			routing.alternateLinks("https://example.org/shop", options)[2]?.href,
		).toBe("https://example.org/shop/en");
		expect(
			routing.alternateLinks("https://example.org/shopping/fr", options),
		).toStrictEqual([]);
		expect(
			routing.alternateLinks("https://example.org/shop/api", options),
		).toStrictEqual([]);
	});

	it("keeps deployment paths on language domains without repeating a shared base", () => {
		const routing = defineRouting({
			config,
			domains: { en: "example.org", fr: "https://example.fr/shop" },
		});
		const en = "https://example.org/shop/about";
		const fr = "https://example.fr/shop/about";
		for (const page of [en, fr]) {
			expect(routing.alternateLinks(page, { basePath: "/shop" })).toStrictEqual(
				[alternate("en", en), alternate("fr", fr), alternate("x-default", en)],
			);
		}
	});

	it("uses configured domain origins, ports and deployment paths", () => {
		const routing = defineRouting({
			config,
			pathnames,
			domains: { en: "example.org", fr: "https://example.fr:8443/shop" },
		});
		const en = "https://example.org/about";
		const fr = "https://example.fr:8443/shop/%C3%A0-propos";
		expect(routing.alternateLinks(fr)).toStrictEqual([
			alternate("en", en),
			alternate("fr", fr),
			alternate("x-default", en),
		]);
	});

	it("combines custom prefixes and domains on the home page", () => {
		const routing = defineRouting({
			config,
			prefix: "always",
			prefixes: { en: "us" },
			domains: { en: "example.org", fr: "example.fr" },
		});
		expect(routing.alternateLinks("https://example.org/us")).toStrictEqual([
			alternate("en", "https://example.org/us"),
			alternate("fr", "https://example.fr/fr"),
			alternate("x-default", "https://example.org/"),
		]);
	});

	it("omits ignored pages and pages without distinct URLs", () => {
		const routing = defineRouting({
			config,
			ignore: ["/api"],
			prefix: "never",
			pathnames,
		});
		expect(
			routing.alternateLinks("https://example.org/api/users"),
		).toStrictEqual([]);
		expect(routing.alternateLinks("https://example.org/")).toStrictEqual([]);
		expect(routing.alternateLinks("https://example.org/about")).toHaveLength(3);
	});

	it("resolves each prefixless translation even with a different saved language", async () => {
		const routing = defineRouting({ config, prefix: "never", pathnames });
		const links = routing.alternateLinks("https://example.org/about/42?p=2");
		expect(links).toHaveLength(3);
		for (const { href, hrefLang } of links.slice(0, 2)) {
			const headers = new Headers({
				accept: "text/html",
				cookie: hrefLang === "fr" ? "LOCALE=en" : "LOCALE=fr",
			});
			await expect(
				routing.server.resolveRequest({ url: href, headers, method: "GET" }),
			).resolves.toMatchObject({
				locale: hrefLang,
				path: "/about/42?p=2",
				redirect: undefined,
			});
		}

		expect(routing.delocalizeUrl("/other").locale).toBeUndefined();
	});

	it("requires an absolute HTTP or HTTPS page URL", () => {
		const routing = defineRouting({ config });
		expect(() => routing.alternateLinks("/about")).toThrow(TypeError);
		expect(() => routing.alternateLinks("file:///about")).toThrow(
			"INVALID_VALUE",
		);
	});
});

describe("alternate links for nested pages", () => {
	it("keeps the same canonical child across translated parents and custom prefixes", () => {
		const routing = defineRouting({
			config,
			prefixes: { fr: "france" },
			pathnames: {
				"/shop": { fr: "/boutique" },
				"/shop/help": { fr: "/shop/help" },
			},
		});
		const en = "https://example.org/shop/help?q=1";
		const fr = "https://example.org/france/shop/help?q=1";
		for (const page of [en, fr])
			expect(routing.alternateLinks(page)).toStrictEqual([
				alternate("en", en),
				alternate("fr", fr),
				alternate("x-default", en),
			]);
	});
});
