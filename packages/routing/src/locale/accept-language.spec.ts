import { afterEach, describe, expect, it, vi } from "vitest";

import { acceptLanguage } from "./accept-language.ts";

const read = (header?: string) =>
	acceptLanguage().server.read({
		request: new Request("https://shop.test/", {
			headers: header === undefined ? {} : { "accept-language": header },
		}),
	});

describe("the languages of a browser", () => {
	it.each([
		["ar-SA,ar;q=0.9,en;q=0.8", ["ar-SA", "ar", "en"]],
		["en;q=0.1,ar;q=0.9", ["ar", "en"]],
		["en-US;q=0.8,fr;q=0.9,de;q=0.6", ["fr", "en-US", "de"]],
		["fr;q=0.8, de;q=0.8", ["fr", "de"]],
		["fr ; q = 0.5, de;Q=0.8", ["de", "fr"]],
		["fr;q=1.000, de;q=0.001", ["fr", "de"]],
	])("are in the order it prefers: %s", (header, languages) => {
		expect(read(header)).toStrictEqual(languages);
	});

	it.each(["ar;q=0,en", "ar;q=0.000,en"])(
		"leave out those it refuses: %s",
		(header) => {
			expect(read(header)).toStrictEqual(["en"]);
		},
	);

	it.each(["fr;q=abc,de", "fr;q=2,de", "fr;q=-1,de", "fr;q=,de", ",,de,"])(
		"leave out what is not valid: %s",
		(header) => {
			expect(read(header)).toStrictEqual(["de"]);
		},
	);

	it.each([undefined, "", "   "])("are none for %j", (header) => {
		expect(read(header)).toStrictEqual([]);
	});

	it("stop after a few, so a crafted header costs nothing", () => {
		expect(read("fr,".repeat(5000))?.length).toBeLessThan(50);
	});
});

describe("the languages of a browser, in the browser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("are its own list", () => {
		vi.stubGlobal("navigator", { languages: ["ar-SA", "en"] });

		expect(acceptLanguage().client.read()).toStrictEqual(["ar-SA", "en"]);
	});
});
