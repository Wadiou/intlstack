import { defineConfig } from "intlstack";
import { describe, expect, it } from "vitest";

import { defineRouting } from "../routing/define-routing.ts";
import type { PrefixMode } from "../routing/routing.types.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });

/** What a reader sends: the language in their cookie, those of their browser, and anything else. */
type Reader = {
	readonly cookie?: string;
	readonly browser?: string;
	readonly headers?: Record<string, string>;
	readonly method?: string;
};

const open = (path: string, reader: Reader = {}, prefix?: PrefixMode) => {
	const headers = new Headers(reader.headers);
	if (reader.cookie) headers.set("cookie", `LOCALE=${reader.cookie}`);
	if (reader.browser) headers.set("accept-language", reader.browser);
	const { method = "GET" } = reader;
	const request = new Request(`https://shop.test${path}`, { headers, method });
	const settings = prefix ? { prefix } : {};
	return defineRouting({
		config,
		ignore: ["/api"],
		...settings,
	}).resolveRequest(request);
};

describe("a URL without a language", () => {
	it.each<[string, Reader, string | undefined]>([
		["/about", { cookie: "fr" }, "/fr/about"],
		["/about", { browser: "fr" }, "/fr/about"],
		["/about", { cookie: "en", browser: "fr" }, undefined],
		["/about", { browser: "de" }, undefined],
		["/about?page=2", { cookie: "fr" }, "/fr/about?page=2"],
		["/", { cookie: "fr" }, "/fr"],
	])("%s for %j goes to %s", async (path, reader, redirect) => {
		await expect(open(path, reader)).resolves.toMatchObject({ redirect });
	});

	it("comes with the language and the page", async () => {
		await expect(
			open("/about?page=2", { cookie: "fr" }),
		).resolves.toStrictEqual({
			locale: "fr",
			from: "persist",
			path: "/about?page=2",
			redirect: "/fr/about?page=2",
		});
	});
});

describe("a URL with a language", () => {
	it.each<[string, Reader, string | undefined]>([
		["/fr/about", { cookie: "en", browser: "en" }, undefined],
		["/FR/about", {}, "/fr/about"],
		["/en/about", { browser: "en" }, "/about"],
		["/en/about", {}, "/about"],
		// Both would come back to French, so English could never be read.
		["/en/about", { cookie: "fr" }, undefined],
		["/en/about", { browser: "fr" }, undefined],
	])("%s for %j goes to %s", async (path, reader, redirect) => {
		await expect(open(path, reader)).resolves.toMatchObject({
			from: "url",
			path: "/about",
			redirect,
		});
	});

	it.each(["/fr/", "/fr/about/"])(
		"keeps its last slash, which the framework decides: %s",
		async (path) => {
			await expect(open(path)).resolves.toMatchObject({ redirect: undefined });
		},
	);
});

describe("what is never redirected", () => {
	it.each<[string, string, Reader]>([
		["an ignored path", "/api/users", {}],
		["a form", "/about", { method: "POST" }],
		["a fetch", "/about", { headers: { "sec-fetch-dest": "empty" } }],
		["an image", "/about", { headers: { "sec-fetch-dest": "image" } }],
		[
			"a fetch of an older browser",
			"/about",
			{ headers: { accept: "application/json" } },
		],
	])("%s", async (_, path, reader) => {
		await expect(
			open(path, { ...reader, cookie: "fr" }),
		).resolves.toMatchObject({ locale: "fr", redirect: undefined });
	});

	it.each<Record<string, string>>([
		{ "sec-fetch-dest": "document" },
		{ accept: "text/html,application/xhtml+xml" },
	])("but a page is: %j", async (headers) => {
		await expect(
			open("/about", { headers, cookie: "fr" }),
		).resolves.toMatchObject({ redirect: "/fr/about" });
	});
});

describe("the other prefix modes", () => {
	it.each<[PrefixMode, string, Reader, string, string | undefined]>([
		["always", "/about", { cookie: "fr" }, "fr", "/fr/about"],
		["always", "/about", {}, "en", "/en/about"],
		["always", "/en/about", { cookie: "fr" }, "en", undefined],
		["never", "/about", { cookie: "fr" }, "fr", undefined],
		["never", "/fr/about", { cookie: "fr" }, "fr", "/about"],
		["never", "/fr/about", {}, "fr", undefined],
	])(
		"%s: %s for %j is in %s, and goes to %s",
		async (prefix, path, reader, locale, redirect) => {
			await expect(open(path, reader, prefix)).resolves.toMatchObject({
				locale,
				redirect,
			});
		},
	);
});

describe("a crafted URL", () => {
	it.each(["//evil.com", "/fr//evil.com", "/en//evil.com", "/FR/%5Cevil.com"])(
		"never leads to another site: %s",
		async (path) => {
			for (const cookie of ["en", "fr"]) {
				const { redirect = "/" } = await open(path, { cookie });

				expect(new URL(redirect, "https://shop.test").host).toBe("shop.test");
			}
		},
	);
});
