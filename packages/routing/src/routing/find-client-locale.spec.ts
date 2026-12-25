import { defineConfig, type IntlstackError } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { custom } from "../locale/custom.ts";
import { localStorage } from "../locale/local-storage.ts";
import { defineRouting } from "./define-routing.ts";
import type { RoutingSettings } from "./routing.types.ts";

type Settings = Omit<RoutingSettings<"en" | "ar" | "pt-BR">, "config">;

/** A browser with a saved language, and the languages of its settings. */
const openBrowser = (saved: string | null, languages: readonly string[]) => {
	vi.stubGlobal("window", { localStorage: { getItem: () => saved } });
	vi.stubGlobal("navigator", { languages });
};

const find = (url: string | URL, settings: Settings = {}) => {
	const onError = vi.fn<(error: IntlstackError) => void>();
	const config = defineConfig({
		locales: ["en", "ar", "pt-BR"],
		defaultLocale: "en",
		onError,
	});
	const routing = defineRouting({
		config,
		persist: [localStorage()],
		...settings,
	});
	return { found: routing.client.findLocale(url), onError };
};

describe("the language of a page, in a browser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		["the one in the URL, before all others", "/ar/auth", "pt-BR", "ar", "url"],
		["then the one the reader chose", "/auth", "ar", "ar", "persist"],
		["then the one of the browser", "/auth", null, "pt-BR", "infer"],
		["not a saved one that the app does not have", "/", "de", "pt-BR", "infer"],
	])("is %s", async (_, url, saved, locale, from) => {
		openBrowser(saved, ["de", "pt"]);

		await expect(find(url).found).resolves.toStrictEqual({ locale, from });
	});

	it("is the default one in the end", async () => {
		openBrowser(null, ["de"]);

		await expect(find("/auth").found).resolves.toStrictEqual({
			locale: "en",
			from: "default",
		});
	});

	it("is found from the address of the page", async () => {
		openBrowser(null, []);

		await expect(
			find(new URL("https://shop.test/ar/auth?page=2")).found,
		).resolves.toStrictEqual({ locale: "ar", from: "url" });
	});

	it("is read from a cookie too", async () => {
		openBrowser(null, []);
		vi.stubGlobal("document", { cookie: "LOCALE=ar" });

		await expect(
			find("/", { persist: [cookie()] }).found,
		).resolves.toMatchObject({ locale: "ar", from: "persist" });
	});

	it("skips a place that is only on a server", async () => {
		openBrowser("ar", []);
		const account = custom({
			server: { read: () => "pt-BR", write: () => {} },
			client: false,
		});

		await expect(
			find("/", { persist: [account, localStorage()] }).found,
		).resolves.toMatchObject({ locale: "ar" });
	});

	it("is still found when the browser blocks its storage", async () => {
		openBrowser(null, ["ar"]);
		vi.stubGlobal("window", {
			get localStorage() {
				throw new Error("Blocked");
			},
		});
		const { found, onError } = find("/");

		await expect(found).resolves.toMatchObject({ locale: "ar", from: "infer" });
		expect(onError.mock.calls[0]?.[0].code).toBe("PERSIST_FAILED");
	});
});
