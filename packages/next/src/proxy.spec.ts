// @vitest-environment node
import {
	getRedirectUrl,
	getRewrittenUrl,
} from "next/experimental/testing/server.js";
import { NextRequest } from "next/server.js";
import { describe, expect, it } from "vitest";

import { defineConfig, defineRouting, type RoutingSettings } from "./index.ts";
import { createI18nProxy } from "./proxy.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const site = "https://shop.test";

/** Sends a visit to the proxy. `cookie` is the saved locale. */
async function visit(
	path: string,
	options: {
		readonly basePath?: string;
		readonly cookie?: string;
		readonly headers?: Readonly<Record<string, string>>;
		readonly routing?: Partial<RoutingSettings<"en" | "fr">>;
	} = {},
) {
	const { basePath, cookie, headers } = options;
	const routing = defineRouting({ config, ...options.routing });
	const request = new NextRequest(site + path, {
		headers: {
			accept: "text/html",
			"sec-fetch-dest": "document",
			...(cookie && { cookie: `LOCALE=${cookie}` }),
			...headers,
		},
		...(basePath && { nextConfig: { basePath } }),
	});
	return createI18nProxy(routing)(request);
}

describe(createI18nProxy, () => {
	it("rewrites custom prefixes to the locale folder without duplicating the base or decoding the query", async () => {
		const response = await visit("/store/french/a-propos?q=a%23b&q=2", {
			basePath: "/store",
			routing: {
				prefixes: { fr: "french" },
				pathnames: { "/about": { fr: "/a-propos" } },
			},
		});
		expect(getRewrittenUrl(response)).toBe(
			`${site}/store/fr/about?q=a%23b&q=2`,
		);
	});

	it("rewrites a domain and translated pathname beneath the base path", async () => {
		const response = await visit("/store/a-propos?x=1", {
			basePath: "/store",
			routing: {
				domains: { fr: "shop.test", en: "en.shop.test" },
				pathnames: { "/about": { fr: "/a-propos" } },
			},
		});
		expect(getRewrittenUrl(response)).toBe(`${site}/store/fr/about?x=1`);
	});

	it("redirects to the URL of the saved locale, and keeps the query", async () => {
		const response = await visit("/about?page=2", { cookie: "fr" });
		expect(response.status).toBe(307);
		expect(getRedirectUrl(response)).toBe(`${site}/fr/about?page=2`);
		expect(response.headers.get("cache-control")).toBe("no-store");
	});

	it("shows the page of the `[locale]` folder when the URL has no locale", async () => {
		const response = await visit("/about?page=2", { cookie: "en" });
		expect(getRedirectUrl(response)).toBeNull();
		expect(getRewrittenUrl(response)).toBe(`${site}/en/about?page=2`);
	});

	it("leaves a URL that already matches the folder, and saves its locale", async () => {
		const response = await visit("/fr/about");
		expect(getRedirectUrl(response)).toBeNull();
		expect(getRewrittenUrl(response)).toBeNull();
		expect(response.headers.getSetCookie()).toStrictEqual([
			expect.stringMatching(/^LOCALE=fr;/u),
		]);
	});

	it("saves the locale with a redirect too", async () => {
		const response = await visit("/en/about", { cookie: "fr" });
		expect(getRedirectUrl(response)).toBe(`${site}/about`);
		expect(response.headers.getSetCookie()).toStrictEqual([
			expect.stringMatching(/^LOCALE=en;/u),
		]);
	});

	it("always uses the locale as the folder, whatever the URL shows", async () => {
		const renamed = await visit("/francais/about", {
			routing: { prefixes: { fr: "francais" } },
		});
		expect(getRewrittenUrl(renamed)).toBe(`${site}/fr/about`);
		const hidden = await visit("/about", {
			cookie: "fr",
			routing: { prefix: "never" },
		});
		expect(getRewrittenUrl(hidden)).toBe(`${site}/fr/about`);
	});

	it("never redirects the data that Next loads for a link", async () => {
		const response = await visit("/about", {
			cookie: "fr",
			headers: { accept: "*/*", "sec-fetch-dest": "empty", rsc: "1" },
		});
		expect(getRedirectUrl(response)).toBeNull();
		expect(getRewrittenUrl(response)).toBe(`${site}/fr/about`);
	});

	it("leaves an ignored path as it is, and still gives it the headers", async () => {
		const response = await visit("/api/users", {
			cookie: "fr",
			headers: { "x-user": "42" },
			routing: { ignore: ["/api"] },
		});
		expect(getRedirectUrl(response)).toBeNull();
		expect(getRewrittenUrl(response)).toBeNull();
		expect(response.headers.get("x-middleware-request-x-user")).toBe("42");
	});

	it("keeps the `basePath` of the app", async () => {
		const basePath = "/shop";
		const french = await visit("/shop/about", { basePath, cookie: "fr" });
		expect(getRedirectUrl(french)).toBe(`${site}/shop/fr/about`);
		const english = await visit("/shop/about", { basePath, cookie: "en" });
		expect(getRewrittenUrl(english)).toBe(`${site}/shop/en/about`);
	});

	it("keeps encoded delimiters and repeated query values under a base path", async () => {
		const url = "/a%3Fb%23c?q=a%2Fb&q=2";
		const response = await visit(`/shop${url}`, {
			basePath: "/shop",
			cookie: "fr",
		});
		expect(getRedirectUrl(response)).toBe(`${site}/shop/fr${url}`);
	});

	it("gives the page the headers that the app added before", async () => {
		const headers = { "x-user": "42" };
		const same = await visit("/fr/about", { headers });
		const rewritten = await visit("/about", { cookie: "en", headers });
		for (const response of [same, rewritten]) {
			expect(response.headers.get("x-middleware-request-x-user")).toBe("42");
		}
	});
});
