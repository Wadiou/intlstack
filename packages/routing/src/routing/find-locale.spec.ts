import { defineConfig, type IntlstackError } from "intlstack";
import { describe, expect, it, vi } from "vitest";

import { cookie } from "../locale/cookie.ts";
import { custom } from "../locale/custom.ts";
import { defineRouting } from "./define-routing.ts";
import type { RoutingSettings } from "./routing.types.ts";

const config = defineConfig({
	locales: ["en", "ar", "pt-BR"],
	defaultLocale: "en",
});

type Settings = Omit<RoutingSettings<"en" | "ar" | "pt-BR">, "config">;

const find = (
	path: string,
	headers: Record<string, string> = {},
	settings: Settings = {},
) =>
	defineRouting({ config, ...settings }).server.findLocale(
		new Request(`https://shop.test${path}`, { headers }),
	);

describe("the language of a request", () => {
	it("is the one in the URL, before all others", async () => {
		await expect(
			find("/ar/auth", { cookie: "LOCALE=pt-BR", "accept-language": "en" }),
		).resolves.toMatchObject({ locale: "ar", from: "url" });
	});

	it("is then the one the reader chose", async () => {
		await expect(
			find("/auth", { cookie: "LOCALE=ar", "accept-language": "pt-BR" }),
		).resolves.toMatchObject({ locale: "ar", from: "persist" });
	});

	it("is then the one of the browser", async () => {
		await expect(
			find("/auth", { "accept-language": "de,pt;q=0.9,en;q=0.8" }),
		).resolves.toMatchObject({ locale: "pt-BR", from: "infer" });
	});

	it("is the default one in the end", async () => {
		await expect(find("/auth")).resolves.toMatchObject({
			locale: "en",
			from: "default",
		});
		await expect(
			find("/auth", { "accept-language": "de" }),
		).resolves.toMatchObject({ locale: "en", from: "default" });
	});

	it.each(["de", "ar-EG", "%E0%A4%A", "__proto__"])(
		"is not a saved one that the app does not have: %s",
		async (saved) => {
			await expect(
				find("/auth", { cookie: `LOCALE=${saved}`, "accept-language": "ar" }),
			).resolves.toMatchObject({ locale: "ar", from: "infer" });
		},
	);

	it("is found for an ignored path too, so an API can answer in it", async () => {
		await expect(
			find("/api/users", { cookie: "LOCALE=ar" }, { ignore: ["/api"] }),
		).resolves.toMatchObject({ locale: "ar", from: "persist" });
	});

	it("is not looked for in the query", async () => {
		await expect(find("/?next=/ar")).resolves.toMatchObject({ locale: "en" });
	});
});

const down = () => Promise.reject(new Error("The database is down"));

const onServer = (read: () => Promise<string | undefined>) =>
	custom({ server: { read, write: () => {} }, client: false });

describe("the places of the app", () => {
	const account = onServer(() => Promise.resolve("pt-BR"));
	const nobody = onServer(() => Promise.resolve(undefined));

	it("are asked in order, and the first answer wins", async () => {
		const headers = { cookie: "LOCALE=ar" };

		await expect(
			find("/", headers, { persist: [account, cookie()] }),
		).resolves.toMatchObject({ locale: "pt-BR" });
		await expect(
			find("/", headers, { persist: [nobody, cookie()] }),
		).resolves.toMatchObject({ locale: "ar" });
	});

	it("can guess with something else than the browser", async () => {
		const country = { server: { read: () => "ar-EG" }, client: false } as const;

		await expect(
			find("/", { "accept-language": "pt-BR" }, { infer: [country] }),
		).resolves.toMatchObject({ locale: "ar", from: "infer" });
	});

	it("can be none, so that only the URL counts", async () => {
		await expect(
			find(
				"/",
				{ cookie: "LOCALE=ar", "accept-language": "ar" },
				{ persist: [], infer: [] },
			),
		).resolves.toMatchObject({ locale: "en", from: "default" });
	});

	it("are skipped on a server when they only exist in the browser", async () => {
		const storage = custom({
			server: false,
			client: { read: () => "pt-BR", write: () => {} },
		});

		await expect(
			find("/", { cookie: "LOCALE=ar" }, { persist: [storage, cookie()] }),
		).resolves.toMatchObject({ locale: "ar" });
	});

	it("are skipped and reported when they fail", async () => {
		const onError = vi.fn<(error: IntlstackError) => void>();
		const routing = defineRouting({
			config: defineConfig({
				locales: ["en", "ar"],
				defaultLocale: "en",
				onError,
			}),
			persist: [onServer(down)],
			infer: [
				{ server: false, client: { read: () => "en" } },
				{ server: { read: down }, client: false },
				{ server: { read: () => "ar" }, client: false },
			],
		});

		await expect(
			routing.server.findLocale(new Request("https://shop.test/")),
		).resolves.toMatchObject({ locale: "ar", from: "infer" });
		expect(onError.mock.calls.map(([{ code }]) => code)).toStrictEqual([
			"PERSIST_FAILED",
			"INFER_FAILED",
		]);
	});
});

describe("provider isolation", () => {
	it("leaves lower priority providers untouched once the language is known", async () => {
		const unused = vi.fn<() => false>(() => false);
		const fallback = custom({
			client: false,
			get server() {
				return unused();
			},
		});
		const settings = { persist: [cookie(), fallback] };
		await expect(find("/ar", {}, settings)).resolves.toMatchObject({
			from: "url",
		});
		await expect(
			find("/", { cookie: "LOCALE=en" }, settings),
		).resolves.toMatchObject({ from: "persist" });
		expect(unused).not.toHaveBeenCalled();
	});
});
