// @vitest-environment node
import { defineRouting } from "@intlstack/routing";
import { getGlobalStartContext } from "@tanstack/react-start";
import { describe, expect, it, vi } from "vitest";

import { config, fr } from "../tests/app.ts";
import { getRouter } from "../tests/get-router.ts";
import { createCatalog, createI18n, type MessageSource } from "./index.ts";
import { i18nMiddleware } from "./start.ts";

// Start only has a context while it answers a request.
vi.mock(import("@tanstack/react-start"), async (load) => ({
	...(await load()),
	getGlobalStartContext: vi.fn<() => undefined>(),
}));

type Visit = {
	readonly url: string;
	readonly headers?: Record<string, string>;
	readonly page?: Response;
};

/** Opens a URL as a browser does, and runs the middleware as Start does. */
async function visit({ url, headers, page = new Response("page") }: Visit) {
	const request = new Request(`https://shop.test${url}`, {
		headers: { accept: "text/html", ...headers },
	});
	const next = vi.fn<() => Promise<unknown>>(async () => ({
		request,
		pathname: url,
		context: {},
		response: page,
	}));
	const { server } = i18nMiddleware(defineRouting({ config })).options;
	const answer = await server?.({
		request,
		next,
		pathname: url,
		context: {},
		handlerType: "router",
	} as never);

	const response = answer instanceof Response ? answer : answer?.response;
	if (!response) throw new Error("No response");
	return { next, page, response };
}

describe(i18nMiddleware, () => {
	it("redirects to the URL of the reader's locale", async () => {
		const { next, response } = await visit({
			url: "/about?page=2",
			headers: { cookie: "LOCALE=fr" },
		});

		expect(response.status).toBe(307);
		expect(response.headers.get("location")).toBe("/fr/about?page=2");
		// Another reader must not get this answer from a shared cache.
		expect(response.headers.get("cache-control")).toBe("no-store");
		expect(next).not.toHaveBeenCalled();
	});

	it("saves the locale of a redirect", async () => {
		const { response } = await visit({
			url: "/en/about",
			headers: { cookie: "LOCALE=fr" },
		});

		expect(response.headers.get("location")).toBe("/about");
		expect(response.headers.getSetCookie()).toStrictEqual([
			expect.stringContaining("LOCALE=en"),
		]);
	});

	it("shows a page, and saves the locale of its URL", async () => {
		const { response } = await visit({ url: "/fr/about" });

		expect(response.status).toBe(200);
		await expect(response.text()).resolves.toBe("page");
		expect(response.headers.getSetCookie()).toStrictEqual([
			expect.stringContaining("LOCALE=fr"),
		]);
	});

	it("keeps the headers and the cookies of the page", async () => {
		const page = new Response("page", { status: 404 });
		page.headers.append("set-cookie", "cart=1");
		page.headers.set("x-shop", "yes");
		const { response } = await visit({ url: "/fr/nope", page });

		expect(response.status).toBe(404);
		expect(response.headers.get("x-shop")).toBe("yes");
		expect(response.headers.getSetCookie()).toStrictEqual([
			"cart=1",
			expect.stringContaining("LOCALE=fr"),
		]);
	});

	it("saves the locale on a response whose headers cannot change", async () => {
		// The answer of `fetch` is like this one, when a route gives it back as it is.
		const page = Response.redirect("https://shop.test/fr/login");
		const { response } = await visit({ url: "/fr/account", page });

		expect(response.headers.get("location")).toBe("https://shop.test/fr/login");
		expect(response.headers.getSetCookie()).toHaveLength(1);
	});

	it("gives the locale to the app", async () => {
		const { next } = await visit({ url: "/fr/about" });

		expect(next).toHaveBeenCalledExactlyOnceWith({ context: { locale: "fr" } });
	});

	it("changes nothing when the locale is already saved", async () => {
		const { page, response } = await visit({
			url: "/fr/about",
			headers: { cookie: "LOCALE=fr" },
		});

		expect(response).toBe(page);
	});

	it("changes nothing for an image", async () => {
		const { page, response } = await visit({
			url: "/logo.png",
			headers: { accept: "image/*", cookie: "LOCALE=fr" },
		});

		expect(response).toBe(page);
	});
});

describe("i18nMiddleware, for an app in /shop", () => {
	it.each([
		["/shop/about?page=2", "/shop/fr/about?page=2"],
		["/shop", "/shop/fr"],
		["/shop/en/about", "/shop/about"],
	])("redirects %s to %s", async (url, expected) => {
		vi.stubEnv("TSS_ROUTER_BASEPATH", "/shop");
		const { response } = await visit({ url, headers: { cookie: "LOCALE=fr" } });

		expect(response.headers.get("location")).toBe(expected);
	});

	it.each([
		["/shop/fr/about", "fr"],
		// Not in the app: "/shopping" only starts with the same letters.
		["/shopping", "fr"],
	])("shows %s in %s, without a redirect", async (url, locale) => {
		vi.stubEnv("TSS_ROUTER_BASEPATH", "/shop");
		const { next, response } = await visit({
			url,
			headers: { cookie: "LOCALE=fr" },
		});

		expect(response.status).toBe(200);
		expect(next).toHaveBeenCalledExactlyOnceWith({ context: { locale } });
	});
});

const offline = () => Promise.reject(new Error("offline"));

/** Runs `getRouter` on a server. `context` is what the middleware gave to `next`. */
function getServerRouter(
	context: { readonly locale?: string },
	french?: MessageSource,
	url?: string,
) {
	vi.mocked(getGlobalStartContext).mockReturnValue(context as never);
	return getRouter({ french, isServer: true, url });
}

describe("setupI18n on a server", () => {
	it("shares one French download across simultaneous requests and keeps their HTML locales separate", async () => {
		const french = vi.fn<() => Promise<typeof fr>>().mockResolvedValue(fr);
		const catalog = createCatalog({
			config,
			messages: { en: { title: "Shop" }, fr: french },
		});
		const visitPage = (locale: "en" | "fr") => {
			vi.mocked(getGlobalStartContext).mockReturnValueOnce({ locale } as never);
			return getRouter({ isServer: true, i18n: createI18n({ catalog }) });
		};

		const [first, english, second] = await Promise.all([
			visitPage("fr"),
			visitPage("en"),
			visitPage("fr"),
		]);

		expect(french).toHaveBeenCalledOnce();
		expect(
			[first, english, second].map((page) => page.i18n.t("title")),
		).toStrictEqual(["Boutique", "Shop", "Boutique"]);
		expect(first.router.buildLocation({ to: "/about" }).publicHref).toBe(
			"/fr/about",
		);
		expect(english.router.buildLocation({ to: "/about" }).publicHref).toBe(
			"/about",
		);
		await expect(english.router.options.dehydrate?.()).resolves.toStrictEqual({
			app: { cart: 1 },
			isStatic: false,
			now: expect.any(Number),
			locale: "en",
		});
	});

	it("starts in the locale of the request, with its messages", async () => {
		const { i18n, router } = await getServerRouter({ locale: "fr" });

		expect(i18n.t("title")).toBe("Boutique");
		expect(router.buildLocation({ to: "/" }).publicHref).toBe("/fr");
	});

	it("sends the locale to the browser, next to the data of the app", async () => {
		const { router } = await getServerRouter({ locale: "fr" });

		await expect(router.options.dehydrate?.()).resolves.toStrictEqual({
			app: { cart: 1 },
			isStatic: false,
			now: expect.any(Number),
			locale: "fr",
		});
	});

	it.each([
		// The middleware kept "/en", so TanStack must not redirect to "/about", which could be French.
		["/en/about", "/en/about"],
		["/en/about?page=2", "/en/about"],
		// TanStack removes the last slash, and the locale stays.
		["/en/about/", "/en/about"],
		// Another page, so its URL is the usual one.
		["/en/team", "/about"],
		["/about", "/about"],
	])("when %s is open, writes the page about as %s", async (url, expected) => {
		const { router } = await getServerRouter({ locale: "en" }, undefined, url);

		expect(router.buildLocation({ to: "/about" }).publicHref).toBe(expected);
	});

	it("fails when the messages do not load, and does not show another locale", async () => {
		vi.spyOn(console, "error").mockReturnValue();

		await expect(getServerRouter({ locale: "fr" }, offline)).rejects.toThrow(
			"LOAD_FAILED: fr",
		);
	});

	it("says what to add when the middleware is missing", async () => {
		await expect(getServerRouter({})).rejects.toThrow(
			"NO_MIDDLEWARE: i18nMiddleware",
		);
	});
});
