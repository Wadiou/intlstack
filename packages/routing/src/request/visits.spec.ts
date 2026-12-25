import { defineConfig } from "intlstack";
import { describe, expect, it } from "vitest";

import { defineRouting } from "../routing/define-routing.ts";
import type { RoutingSettings } from "../routing/routing.types.ts";

const config = defineConfig({ locales: ["en", "ar"], defaultLocale: "en" });

/** The language a reader saved, those of their browser, and the method when it is not `GET`. */
type Reader = {
	readonly saved?: string;
	readonly browser?: string;
	readonly method?: string;
};

type Settings = Omit<RoutingSettings<"en" | "ar">, "config">;

/** Opens a page, and says what happens in a few words, such as "saves ar, goes to /auth". */
const visit = async (path: string, reader: Reader, settings: Settings) => {
	const { saved, browser, method = "GET" } = reader;
	const headers = new Headers({ "sec-fetch-dest": "document" });
	if (saved) headers.set("cookie", `LOCALE=${saved}`);
	if (browser) headers.set("accept-language", browser);
	const { server } = defineRouting({
		config,
		ignore: ["/dashboard", "/api", "/health"],
		...settings,
	});
	const { cookies, redirect, suggested } = await server.resolveRequest(
		new Request(`https://shop.test${path}`, { headers, method }),
	);
	const events = [
		...cookies.map((text) => `saves ${text.slice(7, text.indexOf(";"))}`),
		...(redirect === undefined ? [] : [`goes to ${redirect}`]),
		...(suggested === undefined ? [] : [`suggests ${suggested}`]),
	];
	return events.join(", ") || "stays";
};

type Row = readonly [id: string, path: string, reader: Reader, result: string];

describe("visits, when the default language has no prefix", () => {
	it.each<Row>([
		// Ignored paths.
		["A1", "/dashboard/todos", { browser: "ar" }, "stays"],
		["A2", "/dashboard/todos", { saved: "ar" }, "stays"],
		["A3", "/api/foo", { browser: "ar" }, "stays"],
		["A4", "/health", { browser: "ar" }, "stays"],
		// A prefix that should not be there.
		["B1", "/en/auth", {}, "goes to /auth"],
		// It stays this time: nothing was saved before, so the browser may refuse cookies.
		["B2", "/ar/dashboard/todos", {}, "saves ar"],
		["B3", "/en", {}, "goes to /"],
		// A language in the URL.
		["C1", "/ar/auth", { browser: "en-US,en;q=0.9" }, "saves ar"],
		["C2", "/ar/auth", { saved: "ar" }, "stays"],
		// No language in the URL.
		["D1", "/auth", { browser: "ar" }, "goes to /ar/auth"],
		["D3", "/auth", { saved: "ar", browser: "ar" }, "goes to /ar/auth"],
		["D4", "/auth", { saved: "en" }, "stays"],
		["D5", "/auth", { saved: "ar", browser: "en" }, "goes to /ar/auth"],
		["D6", "/auth", { browser: "en-US,en;q=0.9" }, "stays"],
		["D7", "/", { browser: "ar-SA,ar;q=0.9" }, "goes to /ar"],
		["D8", "/", { saved: "ar" }, "goes to /ar"],
		["D9", "/auth", { browser: "ar", method: "POST" }, "stays"],
		["D10", "/auth", { saved: "ar", method: "POST" }, "stays"],
		// A language that the app does not have.
		["G1", "/auth", { saved: "de", browser: "ar" }, "goes to /ar/auth"],
		["G2", "/auth", { saved: "de", browser: "en-US,en" }, "stays"],
		["G3", "/auth", { browser: "de-DE,de;q=0.9" }, "stays"],
		["G4", "/ar/auth", { saved: "de" }, "saves ar"],
		["G5", "/auth", { browser: "de;q=0.9,ar;q=0.8" }, "goes to /ar/auth"],
		["G6", "/de/auth", { browser: "en-US,en" }, "stays"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(visit(path, reader, {})).resolves.toBe(result);
	});
});

describe("visits, when every language has a prefix", () => {
	it.each<Row>([
		["E1", "/auth", { browser: "ar" }, "goes to /ar/auth"],
		["E2", "/auth", { saved: "ar" }, "goes to /ar/auth"],
		["E3", "/auth", { browser: "en-US,en;q=0.9" }, "goes to /en/auth"],
		["E4", "/auth", { saved: "en" }, "goes to /en/auth"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(visit(path, reader, { prefix: "always" })).resolves.toBe(
			result,
		);
	});
});

describe("visits, when no language has a prefix", () => {
	it.each<Row>([
		["F1", "/auth", { saved: "ar" }, "stays"],
		// Shown in Arabic, and not saved: it is a guess, and not a choice.
		["F2", "/auth", { browser: "ar" }, "stays"],
		// It stays this time, like B2.
		["F3", "/ar/auth", {}, "saves ar"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(visit(path, reader, { prefix: "never" })).resolves.toBe(
			result,
		);
	});
});

describe("visits, when a path never guesses", () => {
	it.each<Row>([["D11", "/auth", { browser: "ar" }, "stays"]])(
		"%s: %s for %j",
		async (_, path, reader, result) => {
			await expect(
				visit(path, reader, { overrides: [{ paths: ["/auth"], infer: [] }] }),
			).resolves.toBe(result);
		},
	);
});

const suggesting: Settings = {
	overrides: [{ paths: ["/auth"], firstVisit: "suggest" }],
};

describe("visits, when a path suggests a language", () => {
	it.each<Row>([
		["H1", "/auth", { browser: "ar" }, "suggests ar"],
		["H2", "/auth", { browser: "en-US,en" }, "stays"],
		["H3", "/", { browser: "ar" }, "goes to /ar"],
		["H4", "/auth", { saved: "ar", browser: "en" }, "goes to /ar/auth"],
		["H7", "/pricing", { browser: "ar" }, "goes to /ar/pricing"],
		["H9", "/dashboard/todos", { browser: "ar" }, "stays"],
		["H12", "/auth", { browser: "de-DE" }, "stays"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(visit(path, reader, suggesting)).resolves.toBe(result);
	});

	it.each<Row>([
		// The default language has a prefix too, and it is still suggested there.
		["H10", "/auth", { browser: "ar" }, "goes to /en/auth, suggests ar"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(
			visit(path, reader, { ...suggesting, prefix: "always" }),
		).resolves.toBe(result);
	});

	it.each<Row>([
		// Shown in English: a guess is only offered.
		["H11", "/auth", { browser: "ar" }, "suggests ar"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(
			visit(path, reader, { ...suggesting, prefix: "never" }),
		).resolves.toBe(result);
	});
});

describe("visits, when every path suggests a language", () => {
	it.each<Row>([
		["H6", "/auth", { browser: "ar" }, "suggests ar"],
		["H8", "/de/auth", { browser: "ar" }, "suggests ar"],
	])("%s: %s for %j", async (_, path, reader, result) => {
		await expect(visit(path, reader, { firstVisit: "suggest" })).resolves.toBe(
			result,
		);
	});
});
