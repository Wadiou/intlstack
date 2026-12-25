import { defineConfig, type IntlstackError } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { custom } from "../locale/custom.ts";
import { localStorage } from "../locale/local-storage.ts";
import { defineRouting } from "./define-routing.ts";
import type { RoutingSettings } from "./routing.types.ts";

type Settings = Omit<RoutingSettings<"en" | "ar">, "config">;

const open = (settings: Settings = {}) => {
	const items = new Map<string, string>();
	const document = { cookie: "" };
	vi.stubGlobal("document", document);
	vi.stubGlobal("window", {
		localStorage: {
			setItem: (key: string, value: string) => items.set(key, value),
		},
	});
	const onError = vi.fn<(error: IntlstackError) => void>();
	const config = defineConfig({
		locales: ["en", "ar"],
		defaultLocale: "en",
		onError,
	});
	const routing = defineRouting({ config, ...settings });
	return { routing, items, document, onError };
};

describe("changing the language, in a browser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		["/auth?page=2#top", "ar", {}, "/ar/auth?page=2#top"],
		["/ar/auth", "en", {}, "/auth"],
		["/ar/auth", "ar", {}, "/ar/auth"],
		["/auth", "en", { prefix: "always" }, "/en/auth"],
		["/auth", "ar", { prefix: "never" }, "/auth"],
		["/admin", "ar", { ignore: ["/admin"] }, "/admin"],
	] as const)(
		"on %s, to %s with %j, gives %s",
		async (url, locale, settings, expected) => {
			const { routing } = open(settings);

			await expect(routing.client.changeLocale(url, locale)).resolves.toBe(
				expected,
			);
		},
	);

	it("gives the address of the page in the language", async () => {
		const { routing } = open();

		await expect(
			routing.client.changeLocale(
				new URL("https://shop.test/auth?page=2"),
				"ar",
			),
		).resolves.toBe("/ar/auth?page=2");
	});

	it("saves it in every place of the browser", async () => {
		const account = custom({
			server: { read: () => "en", write: () => {} },
			client: false,
		});
		const { routing, items, document } = open({
			persist: [account, localStorage(), cookie()],
		});
		await routing.client.changeLocale("/auth", "ar");

		expect([...items]).toStrictEqual([["LOCALE", "ar"]]);
		expect(document.cookie).toContain("LOCALE=ar;");
	});

	it("still changes it when a place fails", async () => {
		const down = custom({
			server: false,
			client: {
				read: () => "en",
				write: () => Promise.reject(new Error("Offline")),
			},
		});
		const { routing, document, onError } = open({ persist: [down, cookie()] });

		await expect(routing.client.changeLocale("/auth", "ar")).resolves.toBe(
			"/ar/auth",
		);
		expect(document.cookie).toContain("LOCALE=ar;");
		expect(onError.mock.calls.map(([{ code }]) => code)).toStrictEqual([
			"PERSIST_FAILED",
		]);
	});
});
