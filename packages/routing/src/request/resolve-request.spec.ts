import { defineConfig, type IntlstackError } from "intlstack";
import { describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { custom } from "../locale/custom.ts";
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
	}).server.resolveRequest(request);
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
		).resolves.toMatchObject({
			locale: "fr",
			from: "persist",
			path: "/about?page=2",
			redirect: "/fr/about?page=2",
			cookies: [],
		});
	});
});

describe("a URL with a language", () => {
	it.each<[string, Reader, string | undefined]>([
		["/fr/about", { cookie: "en", browser: "en" }, undefined],
		["/FR/about", {}, "/fr/about"],
		["/en/about", { browser: "en" }, "/about"],
		["/en/about", {}, "/about"],
		// English is saved first, so "/about" does not go back to French.
		["/en/about", { cookie: "fr" }, "/about"],
		// Nothing was ever saved, so cookies may be off, and "/about" could go back to French.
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

const saved = (locale: string) => [
	expect.stringContaining(`LOCALE=${locale};`),
];

const read = () => Promise.resolve("fr");

const visit = (path: string, write: (locale: string) => Promise<void>) => {
	const onError = vi.fn<(error: IntlstackError) => void>();
	const account = custom({ server: { read, write }, client: false });
	const routing = defineRouting({
		config: defineConfig({
			locales: ["en", "fr"],
			defaultLocale: "en",
			onError,
		}),
		persist: [account, cookie()],
	});
	const request = new Request(`https://shop.test${path}`);
	return { answer: routing.server.resolveRequest(request), onError };
};

/** What a browser sends when it loads a page before the reader clicks. */
const ahead = { "sec-fetch-dest": "document", "sec-purpose": "prefetch" };

describe("saving the language of the URL", () => {
	it.each<[string, Reader, string]>([
		["/fr/about", {}, "fr"],
		["/fr/about", { cookie: "en" }, "fr"],
		["/en/about", { cookie: "fr" }, "en"],
		["/en/about", { browser: "fr" }, "en"],
	])("%s for %j saves %s", async (path, reader, locale) => {
		await expect(open(path, reader)).resolves.toMatchObject({
			cookies: saved(locale),
		});
	});

	it.each<[string, Reader]>([
		["/fr/about", { cookie: "fr" }],
		["/fr/about", { browser: "fr" }],
		["/about", { browser: "fr" }],
		["/fr/logo.png", { headers: { "sec-fetch-dest": "image" } }],
		["/fr/about", { method: "POST" }],
		["/fr/about", { cookie: "en", headers: ahead }],
	])("%s for %j saves nothing", async (path, reader) => {
		await expect(open(path, reader)).resolves.toMatchObject({ cookies: [] });
	});

	it("does not send a page that is loaded in advance elsewhere", async () => {
		// English is not saved, so "/about" would load the French page.
		await expect(
			open("/en/about", { cookie: "fr", headers: ahead }),
		).resolves.toMatchObject({ locale: "en", redirect: undefined });
	});

	it("saves it in every place", async () => {
		const write = vi.fn<(locale: string) => Promise<void>>(() =>
			Promise.resolve(),
		);

		await expect(visit("/en/about", write).answer).resolves.toMatchObject({
			redirect: "/about",
			cookies: saved("en"),
		});
		expect(write.mock.calls.map(([locale]) => locale)).toStrictEqual(["en"]);
	});

	it("shows the page, and reports it, when a place fails", async () => {
		const { answer, onError } = visit("/en/about", () =>
			Promise.reject(new Error("The database is down")),
		);

		// The account still says French, so "/about" would go back to it.
		await expect(answer).resolves.toMatchObject({
			locale: "en",
			redirect: undefined,
			cookies: saved("en"),
		});
		expect(onError.mock.calls[0]?.[0].code).toBe("PERSIST_FAILED");
	});

	it("asks no place when a page with a language is not opened", async () => {
		const asked = vi.fn<() => Promise<string | undefined>>();
		const account = custom({
			server: { read: asked, write: () => {} },
			client: false,
		});
		await defineRouting({ config, persist: [account] }).server.resolveRequest(
			new Request("https://shop.test/fr/logo.png", {
				headers: { "sec-fetch-dest": "image" },
			}),
		);

		expect(asked).not.toHaveBeenCalled();
	});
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
			for (const chosen of ["en", "fr"]) {
				const { redirect = "/" } = await open(path, { cookie: chosen });

				expect(new URL(redirect, "https://shop.test").host).toBe("shop.test");
			}
		},
	);
});

describe("ignored paths", () => {
	const { server } = defineRouting({
		config: defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
		ignore: ["/api"],
	});

	it.each([
		["/api/users", true],
		["/fr/api/users", true],
		["/about", false],
		["/fr/about", false],
	])("says whether %s is ignored: %s", async (url, isIgnored) => {
		const page = { method: "GET", url };
		const opened = new Headers({ "sec-fetch-dest": "document" });
		const fetched = new Headers({ "sec-fetch-dest": "empty" });
		for (const headers of [opened, fetched]) {
			const answer = await server.resolveRequest({ ...page, headers });
			expect(answer.isIgnored).toBe(isIgnored);
		}
	});
});

describe("provider isolation", () => {
	it("only publishes cookies from providers that finish successfully", async () => {
		const onError = vi.fn<(error: IntlstackError) => void>();
		const account = custom({
			client: false,
			server: {
				read: () => {},
				write: (_locale, { setCookie }) => {
					setCookie("partial=1");
					throw new Error("offline");
				},
			},
		});
		const { server } = defineRouting({
			config: defineConfig({ ...config, onError }),
			persist: [cookie(), account, cookie({ name: "SECOND" })],
		});
		const result = await server.resolveRequest(
			new Request("https://shop.test/fr"),
		);
		expect(result.cookies.map((value) => value.split(";")[0])).toStrictEqual([
			"LOCALE=fr",
			"SECOND=fr",
		]);
		expect(onError).toHaveBeenCalledOnce();
	});
});
