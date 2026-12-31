import { defineConfig, type IntlstackError } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { custom } from "../locale/custom.ts";
import { defineRouting } from "./define-routing.ts";
import type { RoutingSettings } from "./routing.types.ts";

type Settings = Omit<RoutingSettings<"en" | "fr">, "config">;

/** One reader, whose language is saved in an account that the server and the browser can use. */
function visitor(saved: string | undefined, language: string) {
	const write = vi.fn<(locale: string) => void>();
	const read = () => saved;
	const account = custom({ client: { read, write }, server: { read, write } });
	const onError = vi.fn<(error: IntlstackError) => void>();
	const config = defineConfig({
		defaultLocale: "en",
		locales: ["en", "fr"],
		onError,
	});
	vi.stubGlobal("navigator", { languages: [language] });
	const headers = new Headers({ "accept-language": language });

	const routingWith = (settings: Settings) =>
		defineRouting({ config, persist: [account], ...settings });
	return {
		inBrowser: (url: string, settings: Settings = {}) =>
			routingWith(settings).client.resolveUrl(url),
		onServer: (url: string, settings: Settings = {}) =>
			routingWith(settings).server.resolveRequest({
				headers,
				method: "GET",
				url,
			}),
		onError,
		write,
	};
}

describe("opening a URL in a browser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("saves the language of the URL, and gives the clean one", async () => {
		const { inBrowser, write } = visitor("fr", "fr");
		await expect(inBrowser("/en/about?page=2")).resolves.toStrictEqual({
			isIgnored: false,
			from: "url",
			locale: "en",
			path: "/about?page=2",
			redirect: "/about?page=2",
			suggested: undefined,
		});
		expect(write).toHaveBeenCalledExactlyOnceWith("en");
	});

	it("does not save a language that the reader has already", async () => {
		const { inBrowser, write } = visitor("fr", "en");
		await expect(inBrowser("/fr/about")).resolves.toMatchObject({
			locale: "fr",
			redirect: undefined,
		});
		expect(write).not.toHaveBeenCalled();
	});

	it("stays in the URL when its language cannot be saved", async () => {
		const { inBrowser, onError, write } = visitor("fr", "fr");
		write.mockImplementation(() => {
			throw new Error("The storage is full");
		});
		await expect(inBrowser("/en/about")).resolves.toMatchObject({
			locale: "en",
			redirect: undefined,
		});
		expect(onError.mock.calls[0]?.[0].code).toBe("PERSIST_FAILED");
	});

	// The rule is the same on both sides, so every visit has one answer.
	const urls = ["/", "/about?page=2", "/en/about", "/fr/about", "/fr", "/api"];
	const readers = [
		["fr", "en"],
		["en", "fr"],
		[undefined, "fr"],
		[undefined, "de"],
	] as const;
	const settings: readonly Settings[] = [
		{},
		{ prefix: "always" },
		{ prefix: "never" },
		{ firstVisit: "suggest" },
		{ ignore: ["/api"] },
		{ overrides: [{ infer: [], paths: ["/about"] }] },
	];
	const visits = settings.flatMap((setting) =>
		readers.flatMap(([saved, language]) =>
			urls.map((url) => ({ language, saved, setting, url })),
		),
	);

	it.each(visits)(
		"answers like the server: $url, saved $saved, browser $language, $setting",
		async ({ language, saved, setting, url }) => {
			const browser = visitor(saved, language);
			const server = visitor(saved, language);
			const { cookies, ...expected } = await server.onServer(url, setting);

			await expect(browser.inBrowser(url, setting)).resolves.toStrictEqual(
				expected,
			);
			expect(cookies).toStrictEqual([]);
			expect(browser.write.mock.calls.map(([locale]) => locale)).toStrictEqual(
				server.write.mock.calls.map(([locale]) => locale),
			);
		},
	);
});

describe("overlapping client preferences", () => {
	const config = defineConfig({ defaultLocale: "en", locales: ["en", "fr"] });

	it("persists the latest choice even when the first write is slower", async () => {
		let saved = "en";
		const account = custom({
			server: false,
			client: {
				read: () => saved,
				write: async (locale) => {
					if (locale === "fr") await Promise.resolve();
					saved = locale;
				},
			},
		});
		const { client } = defineRouting({ config, persist: [account] });
		await Promise.all([
			client.changeLocale("/", "fr"),
			client.changeLocale("/fr", "en"),
		]);
		expect(saved).toBe("en");
	});

	it("does not let an earlier URL lookup overwrite a later switch", async () => {
		const write = vi.fn<(locale: string) => void>();
		const account = custom({
			server: false,
			client: { read: async () => "en", write },
		});
		const { client } = defineRouting({ config, persist: [account] });
		await Promise.all([
			client.resolveUrl("/fr"),
			client.changeLocale("/", "en"),
		]);
		expect(write).toHaveBeenCalledExactlyOnceWith("en");
	});
});

function gate() {
	let release: () => void;
	// oxlint-disable-next-line promise/avoid-new -- control the order of provider calls
	const ready = new Promise<void>((resolve) => {
		release = resolve;
	});
	return { ready, release: () => release() };
}

describe("client preference ordering", () => {
	const config = defineConfig({
		locales: ["en", "fr", "de"],
		defaultLocale: "en",
	});

	function delayedRead() {
		const started = gate();
		const slow = gate();
		const read = vi
			.fn<() => Promise<string>>()
			.mockImplementationOnce(async () => {
				started.release();
				await slow.ready;
				return "en";
			})
			.mockResolvedValue("en");
		const write = vi.fn<(locale: string) => void>();
		const account = custom({ server: false, client: { read, write } });
		const { client } = defineRouting({
			config,
			persist: [account],
			ignore: ["/api"],
		});
		return { client, release: slow.release, write, started: started.ready };
	}

	it("returns each destination but only persists the explicit choice after a delayed lookup", async () => {
		const { client, release, write, started } = delayedRead();
		const resolving = client.resolveUrl("/fr/cart");
		await started;
		const page = new URL("https://example.org/fr/cart?q=1#total");
		const switching = client.changeLocale(page, "de");
		page.pathname = "/other";
		release();
		await expect(switching).resolves.toBe("/de/cart?q=1#total");
		await expect(resolving).resolves.toMatchObject({
			locale: "fr",
			path: "/cart",
		});
		expect(write).toHaveBeenCalledExactlyOnceWith("de");
	});

	it.each(["/en", "/api"])(
		"does not save a stale choice after %s needs no write",
		async (url) => {
			const { client, release, write, started } = delayedRead();
			const first = client.resolveUrl("/fr");
			await started;
			await client.resolveUrl(url);
			release();
			await first;
			expect(write).not.toHaveBeenCalled();
		},
	);

	it("saves only the newer URL when the earlier lookup finishes last", async () => {
		const { client, release, write, started } = delayedRead();
		const first = client.resolveUrl("/fr");
		await started;
		await client.resolveUrl("/de");
		release();
		await first;
		expect(write).toHaveBeenCalledExactlyOnceWith("de");
	});

	it("saves only the newer URL even when the earlier lookup finishes first", async () => {
		const { client, release, write, started } = delayedRead();
		const first = client.resolveUrl("/fr");
		await started;
		const second = client.resolveUrl("/de");
		release();
		await Promise.all([first, second]);
		expect(write).toHaveBeenCalledExactlyOnceWith("de");
	});

	it("leaves a pending choice alone during a read-only lookup", async () => {
		const { client, release, write, started } = delayedRead();
		const first = client.resolveUrl("/fr");
		await started;
		await client.findLocale("/en");
		release();
		await first;
		expect(write).toHaveBeenCalledExactlyOnceWith("fr");
	});

	it("captures a live browser location before waiting for preferences", async () => {
		const { client, release } = delayedRead();
		const opened = new URL("https://example.com/fr/cart");
		const pending = client.resolveUrl(opened);
		opened.pathname = "/de/shop";
		release();
		await expect(pending).resolves.toMatchObject({
			locale: "fr",
			path: "/cart",
		});
	});

	it("checks the saved language after an outstanding explicit switch finishes", async () => {
		let saved = "en";
		const slow = gate();
		const started = gate();
		const account = custom({
			server: false,
			client: {
				read: () => saved,
				write: async (locale) => {
					started.release();
					await slow.ready;
					saved = locale;
				},
			},
		});
		const { client } = defineRouting({ config, persist: [account] });
		const first = client.changeLocale("/", "fr");
		await started.ready;
		const second = client.resolveUrl("/en");
		await Promise.resolve();
		slow.release();
		await Promise.all([first, second]);
		expect(saved).toBe("en");
	});
});

function blockedAccount() {
	const started = gate();
	const slow = gate();
	const writes: string[] = [];
	const provider = {
		read: () => writes.at(-1) ?? "en",
		write: async (locale: string) => {
			if (locale === "fr") {
				started.release();
				await slow.ready;
			}

			writes.push(locale);
		},
	};
	const account = custom({ server: false, client: provider });
	return {
		provider,
		account,
		writes,
		started: started.ready,
		release: slow.release,
	};
}

describe("independent preferences", () => {
	const config = defineConfig({
		locales: ["en", "fr", "de"],
		defaultLocale: "en",
	});
	afterEach(() => vi.unstubAllGlobals());

	it("reads the last saved locale immediately but resolves a navigation after the write", async () => {
		const { account, started, release } = blockedAccount();
		const { client } = defineRouting({ config, persist: [account] });
		const saving = client.changeLocale("/", "fr");
		await started;
		const resolving = client.resolveUrl("/");
		try {
			await expect(client.findLocale("/")).resolves.toMatchObject({
				locale: "en",
				from: "persist",
			});
		} finally {
			release();
			await saving;
		}

		await expect(resolving).resolves.toMatchObject({
			locale: "fr",
			redirect: "/fr",
		});
	});

	it.each(["resolveUrl", "changeLocale"])(
		"lets a cookie-only override finish %s while an account is blocked",
		async (action) => {
			const document = { cookie: "LOCALE=en" };
			vi.stubGlobal("document", document);
			const { account, started, release } = blockedAccount();
			const { client } = defineRouting({
				config,
				persist: [account],
				overrides: [{ paths: ["/public"], persist: [cookie()] }],
			});
			const pending = client.changeLocale("/private", "fr");
			await started;
			const next =
				action === "resolveUrl"
					? client.resolveUrl("/de/public")
					: client.changeLocale("/public", "de");
			try {
				await vi.waitFor(() => expect(document.cookie).toContain("LOCALE=de;"));
				await next;
			} finally {
				release();
				await pending;
			}
		},
	);

	it("orders a shared account across overrides while writing an independent cookie", async () => {
		const document = { cookie: "" };
		vi.stubGlobal("document", document);
		const { account, started, release, writes } = blockedAccount();
		const place = cookie();
		const { client } = defineRouting({
			config,
			persist: [account, place],
			overrides: [{ paths: ["/admin"], persist: [place, { ...account }] }],
		});
		const first = client.changeLocale("/", "fr");
		await started;
		const second = client.changeLocale("/admin", "de");
		try {
			await vi.waitFor(() => expect(document.cookie).toContain("LOCALE=de;"));
			expect(writes).toStrictEqual([]);
		} finally {
			release();
			await Promise.all([first, second]);
		}

		expect(writes).toStrictEqual(["fr", "de"]);
		expect(document.cookie).toContain("LOCALE=de;");
	});

	it("does not share pending writes between routing instances", async () => {
		const { account, started, release, writes } = blockedAccount();
		const settings = { config, persist: [account] };
		const first = defineRouting(settings).client.changeLocale("/", "fr");
		await started;
		const second = defineRouting(settings).client.changeLocale("/", "de");
		try {
			await vi.waitFor(() => expect(writes).toStrictEqual(["de"]));
		} finally {
			release();
			await Promise.all([first, second]);
		}
	});

	it("reads a higher-priority cookie without waiting for a lower-priority account", async () => {
		vi.stubGlobal("document", { cookie: "LOCALE=en" });
		const { account, started, release } = blockedAccount();
		const { client } = defineRouting({ config, persist: [cookie(), account] });
		const first = client.changeLocale("/", "fr");
		await started;
		try {
			await expect(client.resolveUrl("/")).resolves.toMatchObject({
				locale: "fr",
				from: "persist",
			});
		} finally {
			release();
			await first;
		}
	});

	it("keeps server requests independent on the same provider", async () => {
		const { provider, started, release, writes } = blockedAccount();
		const account = custom({ server: provider, client: false });
		const { server } = defineRouting({ config, persist: [account] });
		const first = server.resolveRequest(new Request("https://shop.test/fr"));
		await started;
		await server.resolveRequest(new Request("https://shop.test/de"));
		release();
		await first;
		expect(writes).toStrictEqual(["de", "fr"]);
	});

	it("allows a later write after an error hook throws", async () => {
		const write = vi
			.fn<(locale: string) => Promise<void>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(undefined);
		const account = custom({
			server: false,
			client: { read: () => "en", write },
		});
		const { client } = defineRouting({
			config: defineConfig({
				locales: ["en", "fr"],
				defaultLocale: "en",
				onError: (error) => {
					throw error;
				},
			}),
			persist: [account],
		});
		await expect(client.changeLocale("/", "fr")).rejects.toMatchObject({
			code: "PERSIST_FAILED",
		});
		await expect(client.changeLocale("/", "en")).resolves.toBe("/");
		expect(write).toHaveBeenCalledTimes(2);
	});
});
