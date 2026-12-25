import { afterEach, describe, expect, it, vi } from "vitest";

import { cookie } from "./cookie.ts";

const request = (header?: string) =>
	new Request("https://shop.test/", {
		headers: header === undefined ? {} : { cookie: header },
	});

describe("the language in a cookie", () => {
	it.each([
		["LOCALE=ar", "ar"],
		["theme=dark; LOCALE=ar; session=abc", "ar"],
		["LOCALE=ar;session=abc", "ar"],
		["LOCALE=pt%2DBR", "pt-BR"],
		["LOCALE=ar; LOCALE=en", "ar"],
	])("is read from %s", (header, value) => {
		expect(cookie().server.read({ request: request(header) })).toBe(value);
	});

	it.each([
		undefined,
		"",
		"theme=dark",
		"MY_LOCALE=ar",
		"LOCALES=ar",
		"LOCALE",
	])("is none for %j", (header) => {
		expect(cookie().server.read({ request: request(header) })).toBeUndefined();
	});

	it("does not fail when it is broken", () => {
		expect(cookie().server.read({ request: request("LOCALE=%E0%A4%A") })).toBe(
			"%E0%A4%A",
		);
	});

	it("can have another name", () => {
		expect(
			cookie({ name: "lang" }).server.read({
				request: request("LOCALE=en; lang=ar"),
			}),
		).toBe("ar");
	});
});

describe("saving the language in a cookie", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const saved = "LOCALE=pt-BR; Path=/; Max-Age=31536000; SameSite=Lax";

	it("is a header of the answer, on a server", () => {
		const setCookie = vi.fn<(cookie: string) => void>();
		void cookie().server.write("pt-BR", { request: request(), setCookie });

		expect(setCookie.mock.calls).toStrictEqual([[saved]]);
	});

	it("goes to the page, in a browser", () => {
		const document = { cookie: "" };
		vi.stubGlobal("document", document);
		void cookie().client.write("pt-BR");

		expect(document.cookie).toBe(saved);
		expect(cookie().client.read()).toBe("pt-BR");
	});
});

describe("the language in a cookie, in a browser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("is read from the page", () => {
		vi.stubGlobal("document", { cookie: "theme=dark; LOCALE=ar" });

		expect(cookie().client.read()).toBe("ar");
	});
});
