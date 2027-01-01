import { defineConfig, type IntlstackError } from "intlstack";
import { describe, expect, it, vi } from "vitest";

import { cookie } from "./cookie.ts";
import { custom } from "./custom.ts";
import type { Persist } from "./locale.types.ts";
import { saveServerLocale } from "./server-persistence.ts";

const save = async (persist: readonly Persist[]) => {
	const onError = vi.fn<(error: IntlstackError) => void>();
	const config = defineConfig({
		locales: ["en", "fr"],
		defaultLocale: "en",
		onError,
	});
	const request = new Request("https://shop.test/fr/about");
	const result = await saveServerLocale(config, persist, "fr", request);
	return { ...result, errors: onError.mock.calls.map(([{ code }]) => code) };
};

/** An account of the app, on the server only. */
const account = (write: (locale: string) => Promise<void>) =>
	custom({ server: { read: () => {}, write }, client: false });

const inCookie = [expect.stringContaining("LOCALE=fr;")];

describe(saveServerLocale, () => {
	it("saves in every place, and gives the cookies to send", async () => {
		const write = vi.fn<(locale: string) => Promise<void>>(() =>
			Promise.resolve(),
		);

		await expect(save([account(write), cookie()])).resolves.toStrictEqual({
			cookies: inCookie,
			isSaved: true,
			errors: [],
		});
		expect(write.mock.calls.map(([locale]) => locale)).toStrictEqual(["fr"]);
	});

	it("still saves in the other places when one fails", async () => {
		const down = account(() => Promise.reject(new Error("Down")));

		await expect(save([down, cookie()])).resolves.toStrictEqual({
			cookies: inCookie,
			isSaved: false,
			errors: ["PERSIST_FAILED"],
		});
	});

	it("skips a place that is only in the browser", async () => {
		const storage = custom({
			server: false,
			client: { read: () => {}, write: () => {} },
		});

		await expect(save([storage])).resolves.toMatchObject({ cookies: [] });
	});
});
