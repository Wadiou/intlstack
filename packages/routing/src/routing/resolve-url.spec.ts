import { defineConfig, type IntlstackError } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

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
