import { defineConfig } from "intlstack";
import { describe, expect, it } from "vitest";

import { defineRouting } from "../index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const pathnames = {
	"/about": { fr: "/a-propos" },
	"/products": { fr: "/produits" },
	"/products/new": { fr: "/nouveautés" },
};
describe("localized routes", () => {
	it("round trips nested paths and preserves suffixes", () => {
		const routing = defineRouting({
			config,
			pathnames,
			persist: [],
			infer: [],
		});
		expect(routing.localizeUrl("/about", "fr")).toBe("/fr/a-propos");
		expect(routing.localizeUrl("/products/42?q=1#top", "fr")).toBe(
			"/fr/produits/42?q=1#top",
		);
		expect(routing.localizeUrl("/fr/produits/42", "en")).toBe("/products/42");
		expect(routing.localizeUrl("/products/new", "fr")).toBe(
			"/fr/nouveaut%C3%A9s",
		);
		expect(routing.delocalizeUrl("/fr/nouveaut%C3%A9s/")).toStrictEqual({
			locale: "fr",
			path: "/products/new/",
		});
	});

	it("switches localized URLs and redirects canonical paths", async () => {
		const routing = defineRouting({
			config,
			pathnames,
			persist: [],
			infer: [],
		});
		expect(routing.localizeUrl("/products2", "fr")).toBe("/fr/products2");
		await expect(
			routing.client.changeLocale("/fr/a-propos?q=1#team", "en"),
		).resolves.toBe("/about?q=1#team");
		await expect(routing.client.resolveUrl("/fr/about")).resolves.toMatchObject(
			{ redirect: "/fr/a-propos" },
		);
	});

	it("rejects ambiguous paths and reserved locale prefixes", () => {
		for (const routes of [
			{ "/a": { fr: "/x" }, "/b": { fr: "/x" } },
			{ "/a": { fr: "/fr/about" }, "/b": {} },
			{ "/a": { fr: "//external" }, "/b": {} },
		] as const) {
			expect(() => defineRouting({ config, pathnames: routes })).toThrow(
				"INVALID_VALUE",
			);
		}
	});
});

describe("dedicated domains", () => {
	const domains = { en: "example.com", fr: "https://example.fr/shop" };

	const routing = defineRouting({
		config,
		pathnames,
		domains,
		persist: [],
		infer: [],
	});
	const url = "https://EXAMPLE.fr/shop/a-propos?q=2";

	it("keeps the deployment path on redirects and removes it for matching", async () => {
		expect(routing.delocalizeUrl(new URL(url))).toStrictEqual({
			locale: "fr",
			path: "/about?q=2",
		});
		await expect(
			routing.client.resolveUrl("https://example.fr/shop/about"),
		).resolves.toMatchObject({ redirect: "/shop/a-propos" });
	});

	it("uses the domain ahead of saved preferences and switches hosts explicitly", async () => {
		const result = await routing.server.resolveRequest({
			url,
			method: "GET",
			headers: new Headers({ accept: "text/html" }),
		});
		expect(result).toMatchObject({
			locale: "fr",
			path: "/about?q=2",
			redirect: undefined,
		});
		await expect(
			routing.client.findLocale(new URL(url)),
		).resolves.toMatchObject({ locale: "fr" });
		await expect(
			routing.client.changeLocale(`${url}#team`, "en"),
		).resolves.toBe("https://example.com/about?q=2#team");
		await expect(
			routing.client.changeLocale("/about?q=2#team", "fr"),
		).resolves.toBe("https://example.fr/shop/a-propos?q=2#team");
		expect(
			routing.delocalizeUrl("https://example.fr.other.test/about").locale,
		).toBeUndefined();
	});

	it.each([
		"https://a@b.com",
		"https://EXAMPLE.com",
		"file:///tmp",
		"https://test/?bad",
	])("rejects invalid or duplicate destination %s", (fr) => {
		expect(() =>
			defineRouting({ config, domains: { ...domains, fr } }),
		).toThrow("INVALID_VALUE");
	});
});

describe("canonical route matching", () => {
	it("reads the same translated path from an absolute URL string and a URL object", () => {
		const routing = defineRouting({ config, pathnames });
		const url = "https://shop.test/fr/produits/../nouveautés?q=1#top";
		expect(routing.delocalizeUrl(url)).toStrictEqual(
			routing.delocalizeUrl(new URL(url)),
		);
		expect(routing.delocalizeUrl(url).path).toBe("/products/new?q=1#top");
	});

	it("lets an explicitly unchanged child override a translated parent", () => {
		const routing = defineRouting({
			config,
			pathnames: { ...pathnames, "/products/help": { fr: "/products/help" } },
		});
		expect(routing.localizeUrl("/products/help/42", "fr")).toBe(
			"/fr/products/help/42",
		);
		expect(routing.localizeUrl("/products/42", "fr")).toBe("/fr/produits/42");
	});
});
