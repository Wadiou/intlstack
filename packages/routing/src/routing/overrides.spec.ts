import { defineConfig } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { localStorage } from "../locale/local-storage.ts";
import { defineRouting } from "./define-routing.ts";
import type { Override } from "./routing.types.ts";

const config = defineConfig({ locales: ["en", "ar"], defaultLocale: "en" });

const overriding = (...overrides: readonly Override[]) =>
	defineRouting({ config, overrides });

const request = (path: string, cookies = "") =>
	new Request(`https://shop.test${path}`, {
		headers: {
			"accept-language": "ar",
			"sec-fetch-dest": "document",
			cookie: cookies,
		},
	});

const stays = undefined;
const none = undefined;

describe("other settings for some paths", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		["/about", "ar", "/ar/about", none],
		["/", "en", stays, "ar"],
		["/admin/users", "en", stays, none],
		["/administrator", "ar", "/ar/administrator", none],
		["/ar/admin", "ar", stays, none],
	])("%s is in %s", async (path, locale, redirect, suggested) => {
		const { server } = overriding(
			{ paths: ["/admin"], infer: [] },
			{ paths: ["/"], firstVisit: "suggest" },
		);

		await expect(server.resolveRequest(request(path))).resolves.toMatchObject({
			locale,
			redirect,
			suggested,
		});
	});

	it("can have another place to save, which is read and written", async () => {
		const { server } = overriding({
			paths: ["/admin"],
			persist: [cookie({ name: "ADMIN" })],
		});
		const cookies = "LOCALE=ar; ADMIN=en";

		await expect(
			server.findLocale(request("/admin", cookies)),
		).resolves.toMatchObject({ locale: "en", from: "persist" });
		await expect(
			server.findLocale(request("/about", cookies)),
		).resolves.toMatchObject({ locale: "ar", from: "persist" });
		await expect(
			server.resolveRequest(request("/ar/admin", cookies)),
		).resolves.toMatchObject({
			cookies: [expect.stringContaining("ADMIN=ar;")],
		});
	});

	it("come from the first rule that covers the path, and only from it", async () => {
		const { server } = overriding(
			{ paths: (path) => path.endsWith("/users"), firstVisit: "suggest" },
			{ paths: ["/admin"], infer: [] },
		);

		await expect(
			server.findLocale(request("/admin/users")),
		).resolves.toMatchObject({ locale: "en", suggested: "ar" });
		await expect(server.findLocale(request("/admin"))).resolves.toMatchObject({
			locale: "en",
			suggested: none,
		});
	});

	it("are the same in a browser", async () => {
		const items = new Map<string, string>();
		vi.stubGlobal("document", { cookie: "" });
		vi.stubGlobal("navigator", { languages: ["ar"] });
		vi.stubGlobal("window", {
			localStorage: {
				getItem: (key: string) => items.get(key) ?? null,
				setItem: (key: string, value: string) => items.set(key, value),
			},
		});
		const { client } = overriding({
			paths: ["/admin"],
			persist: [localStorage()],
			infer: [],
		});

		await expect(client.findLocale("/admin")).resolves.toMatchObject({
			locale: "en",
		});
		await expect(client.findLocale("/about")).resolves.toMatchObject({
			locale: "ar",
		});
		await client.changeLocale("/about", "ar");
		expect(items.size).toBe(0);
		await client.changeLocale("/admin", "ar");
		expect([...items]).toStrictEqual([["LOCALE", "ar"]]);
	});
});
