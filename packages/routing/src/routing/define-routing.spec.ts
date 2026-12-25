import { defineConfig } from "intlstack";
import { describe, expect, it } from "vitest";

import { localStorage } from "../locale/local-storage.ts";
import { defineRouting } from "./define-routing.ts";
import type { PrefixMode, RoutingSettings } from "./routing.types.ts";

const config = defineConfig({
	locales: ["en", "ar", "pt-BR"],
	defaultLocale: "en",
});

type Settings = Omit<RoutingSettings<"en" | "ar" | "pt-BR">, "config">;

const ignore = [
	"/api",
	"/rpc",
	"/health",
	"/dashboard",
	"/dashboard-test",
	"/test-ping",
] as const;

const routing = (settings: Settings = {}) =>
	defineRouting({ config, ignore, ...settings });

describe("reading a URL", () => {
	it.each([
		["/auth", undefined, "/auth"],
		["/", undefined, "/"],
		["/ar/auth", "ar", "/auth"],
		["/ar", "ar", "/"],
		["/ar/", "ar", "/"],
		["/ar/auth/", "ar", "/auth/"],
		["/en/auth", "en", "/auth"],
		["/en", "en", "/"],
		["/de/auth", undefined, "/de/auth"],
	])("finds the language of %s", (url, locale, path) => {
		expect(routing().delocalizeUrl(url)).toStrictEqual({ locale, path });
	});

	it.each([
		["/AR/auth", "ar", "/auth"],
		["/pt-br/auth", "pt-BR", "/auth"],
	])("does not mind the capitals of %s", (url, locale, path) => {
		expect(routing().delocalizeUrl(url)).toStrictEqual({ locale, path });
	});

	it.each(["/arabic/auth", "/about/ar", "/ar-auth", "/area"])(
		"finds none in %s, because only a whole first part counts",
		(url) => {
			expect(routing().delocalizeUrl(url)).toStrictEqual({
				locale: undefined,
				path: url,
			});
		},
	);

	it("removes one language only", () => {
		expect(routing().delocalizeUrl("/ar/en/auth")).toStrictEqual({
			locale: "ar",
			path: "/en/auth",
		});
	});

	it("keeps the query and the hash", () => {
		expect(routing().delocalizeUrl("/ar/auth?next=/en#top").path).toBe(
			"/auth?next=/en#top",
		);
		expect(routing().delocalizeUrl("/ar?page=2").path).toBe("/?page=2");
	});

	it("reads a full URL", () => {
		expect(
			routing().delocalizeUrl("https://shop.test/ar/auth?page=2"),
		).toStrictEqual({ locale: "ar", path: "/auth?page=2" });
	});

	it("reads a URL object", () => {
		const url = new URL("https://shop.test/ar/auth?page=2#top");

		expect(routing().delocalizeUrl(url)).toStrictEqual({
			locale: "ar",
			path: "/auth?page=2#top",
		});
	});

	it.each(["always", "never"] as const)(
		"is the same when the prefix is %s, so an old link keeps its language",
		(prefix) => {
			expect(routing({ prefix }).delocalizeUrl("/ar/auth").locale).toBe("ar");
			expect(routing({ prefix }).delocalizeUrl("/en/auth").locale).toBe("en");
			expect(routing({ prefix }).delocalizeUrl("/auth").locale).toBeUndefined();
		},
	);
});

describe("a crafted URL", () => {
	it.each([
		["/ar//evil.com", "/evil.com"],
		["/ar////evil.com", "/evil.com"],
		["//evil.com", "/evil.com"],
		["/ar/\\evil.com", "/%5Cevil.com"],
		["/ar/\t/evil.com", "/evil.com"],
		["/ar/%5Cevil.com", "/%5Cevil.com"],
		["/ar/%255Cevil.com", "/%255Cevil.com"],
		["/ar/%2509/evil.com", "/%2509/evil.com"],
	])("%j stays on the site", (url, path) => {
		const page = routing().delocalizeUrl(url).path;

		expect(page).toBe(path);
		expect(new URL(page, "https://shop.test").origin).toBe("https://shop.test");
	});

	it.each(["/%E0%A4%A", "/%", "/a%25b"])("%s is left as it is", (url) => {
		expect(routing().delocalizeUrl(url)).toStrictEqual({
			locale: undefined,
			path: url,
		});
	});
});

describe("writing a URL", () => {
	it.each([
		["/auth", "ar", "/ar/auth"],
		["/auth", "pt-BR", "/pt-BR/auth"],
		["/", "ar", "/ar"],
		["/auth/", "ar", "/ar/auth/"],
		["/auth", "en", "/auth"],
		["/", "en", "/"],
		["/auth?page=2#top", "ar", "/ar/auth?page=2#top"],
		["/?page=2", "ar", "/ar?page=2"],
	] as const)("%s in %s is %s", (path, locale, url) => {
		expect(routing().localizeUrl(path, locale)).toBe(url);
	});

	it.each([
		["/ar/auth", "en", "/auth"],
		["/ar/auth", "pt-BR", "/pt-BR/auth"],
		["/ar/auth", "ar", "/ar/auth"],
	] as const)("changes the language of %s to %s", (path, locale, url) => {
		expect(routing().localizeUrl(path, locale)).toBe(url);
	});

	it.each([
		"https://other.com/auth",
		"//cdn.com/a.js",
		"mailto:sam@shop.test",
		"#top",
		"?page=2",
		"auth",
		"",
	])("leaves %j alone, because it is not a page of the app", (path) => {
		expect(routing().localizeUrl(path, "ar")).toBe(path);
	});

	it("gives every language a prefix with `always`", () => {
		const { localizeUrl } = routing({ prefix: "always" });

		expect(localizeUrl("/auth", "en")).toBe("/en/auth");
		expect(localizeUrl("/", "ar")).toBe("/ar");
	});

	it("gives none a prefix with `never`", () => {
		const { localizeUrl } = routing({ prefix: "never" });

		expect(localizeUrl("/auth", "ar")).toBe("/auth");
		expect(localizeUrl("/ar/auth", "ar")).toBe("/auth");
	});

	it.each(["/auth", "/", "/auth?page=2#top"])(
		"can be read back: %s",
		(path) => {
			const { localizeUrl, delocalizeUrl } = routing();

			expect(delocalizeUrl(localizeUrl(path, "ar"))).toStrictEqual({
				locale: "ar",
				path,
			});
		},
	);
});

describe("prefixes of the app", () => {
	it("take the place of the locale", () => {
		const { localizeUrl, delocalizeUrl } = routing({
			prefixes: { ar: "arabic" },
		});

		expect(localizeUrl("/auth", "ar")).toBe("/arabic/auth");
		expect(localizeUrl("/auth", "en")).toBe("/auth");
		expect(delocalizeUrl("/arabic/auth")).toStrictEqual({
			locale: "ar",
			path: "/auth",
		});
		expect(delocalizeUrl("/ar/auth").locale).toBeUndefined();
	});

	it("can be in any script", () => {
		const { localizeUrl, delocalizeUrl } = routing({
			prefixes: { ar: "عربي" },
		});
		const url = localizeUrl("/auth", "ar");

		expect(new URL(url, "https://shop.test").pathname).toBe(url);
		expect(delocalizeUrl(url).locale).toBe("ar");
		expect(delocalizeUrl("/عربي/auth").locale).toBe("ar");
	});

	it.each(["", "a/b", "/ar", "a b", "a?", "a#b", "..", "a%"])(
		"cannot be %j",
		(prefix) => {
			expect(() => routing({ prefixes: { ar: prefix } })).toThrow(
				expect.objectContaining({ code: "INVALID_PREFIX" }),
			);
		},
	);

	it.each(["en", "EN"])("cannot be shared, as %s here", (prefix) => {
		expect(() => routing({ prefixes: { ar: prefix } })).toThrow(
			expect.objectContaining({ code: "DUPLICATE_PREFIX" }),
		);
	});
});

describe("ignored paths", () => {
	it.each([
		"/api",
		"/api/foo",
		"/rpc",
		"/health",
		"/dashboard/todos",
		"/dashboard-test/foo",
		"/test-ping",
		"/api?page=2",
	])("%s never has a language", (path) => {
		const { localizeUrl, delocalizeUrl } = routing({ prefix: "always" });

		expect(delocalizeUrl(path)).toStrictEqual({ locale: undefined, path });
		expect(localizeUrl(path, "ar")).toBe(path);
	});

	it("are not those that only start the same", () => {
		expect(routing().localizeUrl("/apis", "ar")).toBe("/ar/apis");
	});

	it("lose a language they were given", () => {
		expect(routing().delocalizeUrl("/ar/dashboard/todos")).toStrictEqual({
			locale: "ar",
			path: "/dashboard/todos",
		});
		expect(routing().localizeUrl("/ar/dashboard/todos", "ar")).toBe(
			"/dashboard/todos",
		);
	});

	it("can be the home page alone", () => {
		const { localizeUrl } = routing({ ignore: ["/"] });

		expect(localizeUrl("/", "ar")).toBe("/");
		expect(localizeUrl("/auth", "ar")).toBe("/ar/auth");
	});

	it("can be chosen by a function, which gets no query", () => {
		const { localizeUrl } = routing({
			ignore: (path) => path.endsWith(".pdf"),
		});

		expect(localizeUrl("/menu.pdf?page=2", "ar")).toBe("/menu.pdf?page=2");
		expect(localizeUrl("/menu", "ar")).toBe("/ar/menu");
	});
});

describe("settings that cannot work", () => {
	it("are refused: no language in the URL, and nowhere to save it", () => {
		expect(() => routing({ prefix: "never", persist: [] })).toThrow(
			expect.objectContaining({ code: "NO_PERSIST" }),
		);
	});

	it.each<PrefixMode>(["as-needed", "always"])(
		"are not these: with the prefix %s, the URL keeps the language",
		(prefix) => {
			expect(() => routing({ prefix, persist: [] })).not.toThrow();
		},
	);

	it("are not these: a place that is only in the browser", () => {
		expect(() =>
			routing({ prefix: "never", persist: [localStorage()] }),
		).not.toThrow();
	});
});
