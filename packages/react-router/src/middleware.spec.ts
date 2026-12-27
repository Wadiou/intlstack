import {
	createStaticHandler,
	RouterContextProvider,
	type LoaderFunctionArgs,
} from "react-router";
import { describe, expect, it, vi } from "vitest";

import {
	createCatalog,
	createI18nMiddleware,
	defineConfig,
	defineRouting,
} from "./index.ts";

function app(basename = "/") {
	const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
	const french = vi.fn<() => Promise<{ title: string }>>(async () => ({
		title: "Boutique",
	}));
	const catalog = createCatalog({
		config,
		messages: { en: { title: "Shop" }, fr: french },
	});
	const routing = defineRouting({ config, ignore: ["/api"] });
	const { middleware, i18n } = createI18nMiddleware({
		catalog,
		routing,
		basename,
	});

	const loader = vi.fn<
		(args: LoaderFunctionArgs<RouterContextProvider>) => Promise<Response>
	>(async ({ context }: LoaderFunctionArgs<RouterContextProvider>) => {
		const { t, locale } = context.get(i18n);
		await Promise.resolve();
		return new Response(t("title"), {
			headers: { "content-language": locale, "set-cookie": "cart=1" },
		});
	});

	const handler = createStaticHandler(
		[
			{
				path: "*",
				middleware: [middleware],
				loader,
				action: async ({
					request,
					context,
				}: LoaderFunctionArgs<RouterContextProvider>) =>
					new Response(
						`${context.get(i18n).t("title")}${await request.text()}`,
					),
			},
		],
		{ basename },
	);

	async function visit(path: string, init?: RequestInit): Promise<Response> {
		const request = new Request(`https://shop.test${path}`, init);
		return await handler.queryRoute(request, {
			requestContext: new RouterContextProvider(),
			generateMiddlewareResponse: (query) => query(request),
		});
	}

	return { visit, french, loader };
}

describe(createI18nMiddleware, () => {
	it("isolates concurrent loaders and shares one French download", async () => {
		const { visit, french } = app();
		const responses = await Promise.all([
			visit("/fr/about"),
			visit("/about"),
			visit("/fr"),
		]);
		await expect(
			Promise.all(responses.map((response) => response.text())),
		).resolves.toStrictEqual(["Boutique", "Shop", "Boutique"]);
		expect(french).toHaveBeenCalledOnce();
	});

	it("redirects a document before loading messages and keeps the query", async () => {
		const { visit, french, loader } = app();
		const response = await visit("/about?page=2", {
			headers: { cookie: "LOCALE=fr" },
		});
		expect(response.status).toBe(307);
		expect(response.headers.get("location")).toBe("/fr/about?page=2");
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(loader).not.toHaveBeenCalled();
		expect(french).not.toHaveBeenCalled();
	});

	it("reads a locale after the router basename", async () => {
		const { visit } = app("/shop");
		const response = await visit("/shop/fr/about");
		await expect(response.text()).resolves.toBe("Boutique");
	});

	it("keeps the basename before the locale on redirects", async () => {
		const { visit } = app("/shop/");
		const response = await visit("/shop/about?page=2", {
			headers: { cookie: "LOCALE=fr" },
		});
		expect(response.headers.get("location")).toBe("/shop/fr/about?page=2");
	});

	it("treats the bare basename as the home page", async () => {
		const { visit } = app("/shop");
		const response = await visit("/shop", { headers: { cookie: "LOCALE=fr" } });
		expect(response.headers.get("location")).toBe("/shop/fr");
	});

	it("adds a locale cookie without replacing the loader's cookie", async () => {
		const { visit } = app();
		const response = await visit("/fr/about");
		expect(response.headers.getSetCookie()).toStrictEqual([
			"cart=1",
			expect.stringContaining("LOCALE=fr"),
		]);
	});

	it("passes the original form body and locale to an action", async () => {
		const { visit } = app();
		const response = await visit("/cart", {
			method: "POST",
			headers: { cookie: "LOCALE=fr" },
			body: "!",
		});
		await expect(response.text()).resolves.toBe("Boutique!");
	});

	it("lets ignored routes read the language without redirecting", async () => {
		const { visit } = app();
		const response = await visit("/api/orders", {
			headers: { "accept-language": "fr" },
		});
		await expect(response.text()).resolves.toBe("Boutique");
		expect(response.headers.getSetCookie()).toStrictEqual(["cart=1"]);
	});

	it("does not save a prefetched language", async () => {
		const { visit } = app();
		const response = await visit("/fr/about", {
			headers: { "sec-purpose": "prefetch" },
		});
		expect(response.headers.get("content-language")).toBe("fr");
		expect(response.headers.getSetCookie()).toStrictEqual(["cart=1"]);
	});

	it("keeps an explicit locale cookie on a canonical redirect", async () => {
		const { visit } = app();
		const response = await visit("/en/cart", {
			headers: { cookie: "LOCALE=fr" },
		});
		expect(response.headers.get("location")).toBe("/cart");
		expect(response.headers.get("set-cookie")).toContain("LOCALE=en");
	});

	it("retries a failed locale without running the loader in another language", async () => {
		const { visit, french, loader } = app();
		french.mockRejectedValueOnce(new Error("offline"));
		await expect(visit("/fr")).rejects.toMatchObject({ code: "LOAD_FAILED" });
		expect(loader).not.toHaveBeenCalled();
		const response = await visit("/fr");
		await expect(response.text()).resolves.toBe("Boutique");
	});
});
