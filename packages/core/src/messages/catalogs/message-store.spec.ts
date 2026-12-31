import { describe, expect, it, vi } from "vitest";

import { createMessageStore, snapshot } from "./message-store.ts";

const en = { title: "Shop" };
const fr = { title: "Boutique" };

describe(createMessageStore, () => {
	it("shares an in-flight fallback across readers and preserves earlier snapshots", async () => {
		const french = vi.fn<() => Promise<typeof fr>>(async () => fr);
		const store = createMessageStore(["en", "fr", "fr-CA"], { en, fr: french });
		const before = snapshot(store, ["en", "fr"]);

		await Promise.all([
			store.load(["fr-CA", "fr", "en"]),
			store.load(["fr", "en"]),
		]);
		await store.load(["fr"]);

		expect(french).toHaveBeenCalledOnce();
		expect(before).toStrictEqual({ en });
		expect(snapshot(store, ["en", "fr"])).toStrictEqual({ en, fr });
		expect(store.has(["fr-CA", "fr", "en"])).toBeTruthy();
	});

	it("retries only the failed source after a shared failure", async () => {
		const english = vi.fn<() => Promise<typeof en>>(async () => en);
		const french = vi
			.fn<() => Promise<typeof fr>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValue(fr);
		const store = createMessageStore(["en", "fr"], { en: english, fr: french });
		const failed = await Promise.allSettled([
			store.load(["fr", "en"]),
			store.load(["fr"]),
		]);

		expect(failed).toMatchObject([
			{ status: "rejected", reason: { code: "LOAD_FAILED" } },
			{ status: "rejected", reason: { code: "LOAD_FAILED" } },
		]);
		expect(store.has(["fr"])).toBeFalsy();
		await store.load(["fr", "en"]);
		expect(snapshot(store, ["en", "fr"])).toStrictEqual({ en, fr });
		expect(english).toHaveBeenCalledOnce();
		expect(french).toHaveBeenCalledTimes(2);
	});

	it.each(["[]", '{"default":[]}', '{"default":null}'])(
		"rejects malformed downloads of %s",
		async (json) => {
			const store = createMessageStore(["en"], {
				en: async () => JSON.parse(json),
			});
			await expect(store.load(["en"])).rejects.toMatchObject({
				code: "LOAD_FAILED",
				cause: { code: "NOT_MESSAGES" },
			});
			expect(store.has(["en"])).toBeFalsy();
		},
	);

	it("keeps catalogs with the same locale independent", async () => {
		const first = createMessageStore(["en"], {
			en: async () => ({ default: en }),
		});
		const second = createMessageStore(["en"], {
			en: async () => ({ title: "Store" }),
		});

		await first.load(["en"]);
		expect(second.has(["en"])).toBeFalsy();
		await second.load(["en"]);
		expect(snapshot(first, ["en"])).toStrictEqual({ en });
		expect(snapshot(second, ["en"])).toStrictEqual({ en: { title: "Store" } });
	});
});

describe("a JSON file imported through a bundler", () => {
	it("is unwrapped, though each of its keys is also a named export", async () => {
		const content = { title: "Boutique", cart: { add: "Ajouter" } };
		const store = createMessageStore<"fr">(["fr"], {
			fr: async () => ({ default: content, ...content }),
		});

		await store.load(["fr"]);

		expect(snapshot(store, ["fr"])).toStrictEqual({ fr: content });
	});
});
