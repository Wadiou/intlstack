import { defineConfig } from "intlstack";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineRouting } from "./define-routing.ts";
import type { PrefixMode } from "./routing.types.ts";

const config = defineConfig({ locales: ["en", "ar"], defaultLocale: "en" });

const suggesting = (prefix?: PrefixMode) =>
	defineRouting({ config, firstVisit: "suggest", prefix });

const request = (path: string, browser: string, saved?: string) =>
	new Request(`https://shop.test${path}`, {
		headers: {
			"accept-language": browser,
			"sec-fetch-dest": "document",
			...(saved === undefined ? {} : { cookie: `LOCALE=${saved}` }),
		},
	});

const stays = undefined;
const none = undefined;

describe("suggesting a language on the first visit", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		["/about", "ar", undefined, "en", stays, "ar"],
		["/about", "en-US", undefined, "en", stays, none],
		["/about", "de", undefined, "en", stays, none],
		["/about", "en", "ar", "ar", "/ar/about", none],
		["/about", "ar", "en", "en", stays, none],
		["/ar/about", "en", undefined, "ar", stays, none],
	])(
		"%s, for a browser in %s with %s saved, is in %s",
		async (path, browser, saved, locale, redirect, suggested) => {
			await expect(
				suggesting().server.resolveRequest(request(path, browser, saved)),
			).resolves.toMatchObject({ locale, redirect, suggested });
		},
	);

	it.each([
		["as-needed", stays],
		["always", "/en/about"],
		["never", stays],
	] as const)("works with the prefix %s", async (prefix, redirect) => {
		await expect(
			suggesting(prefix).server.resolveRequest(request("/about", "ar")),
		).resolves.toMatchObject({ locale: "en", redirect, suggested: "ar" });
	});

	it("is still suggested after the redirect to the prefix", async () => {
		const { server } = suggesting("always");

		await expect(
			server.resolveRequest(request("/en/about", "ar")),
		).resolves.toMatchObject({
			locale: "en",
			redirect: stays,
			suggested: "ar",
		});
		await expect(
			server.resolveRequest(request("/en/about", "ar", "en")),
		).resolves.toMatchObject({ suggested: none });
	});

	it("saves nothing, so it is suggested until the reader answers", async () => {
		await expect(
			suggesting().server.resolveRequest(request("/about", "ar")),
		).resolves.toMatchObject({ cookies: [] });
	});

	it("is the same for a request that is not a page", async () => {
		await expect(
			suggesting().server.findLocale(request("/api/users", "ar")),
		).resolves.toStrictEqual({
			locale: "en",
			from: "default",
			suggested: "ar",
		});
	});

	it("is the same in a browser", async () => {
		vi.stubGlobal("document", { cookie: "" });
		vi.stubGlobal("navigator", { languages: ["ar-SA"] });

		await expect(
			suggesting().client.findLocale("/about"),
		).resolves.toStrictEqual({
			locale: "en",
			from: "default",
			suggested: "ar",
		});
	});

	it("is not done unless the app asks for it", async () => {
		await expect(
			defineRouting({ config }).server.resolveRequest(request("/about", "ar")),
		).resolves.toMatchObject({ redirect: "/ar/about", suggested: none });
	});
});
