import { afterEach, describe, expect, it, vi } from "vitest";

import { localStorage } from "./local-storage.ts";

/** The storage of a browser. */
const openBrowser = (saved: Record<string, string> = {}) => {
	const items = new Map(Object.entries(saved));
	vi.stubGlobal("window", {
		localStorage: {
			getItem: (key: string) => items.get(key) ?? null,
			setItem: (key: string, value: string) => items.set(key, value),
		},
	});
	return items;
};

describe(localStorage, () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("reads the language that was saved", () => {
		openBrowser({ LOCALE: "ar" });

		expect(localStorage().client.read()).toBe("ar");
	});

	it("gives nothing when none was saved", () => {
		openBrowser();

		expect(localStorage().client.read()).toBeUndefined();
	});

	it("saves a language", () => {
		const items = openBrowser();
		void localStorage().client.write("ar");

		expect([...items]).toStrictEqual([["LOCALE", "ar"]]);
	});

	it("can have another key", () => {
		openBrowser({ LOCALE: "en", lang: "ar" });

		expect(localStorage({ key: "lang" }).client.read()).toBe("ar");
	});

	it("does not exist on a server", () => {
		expect(localStorage()).toMatchObject({ server: false });
	});
});
