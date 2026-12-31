import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { MessageStore } from "./message-store.ts";

/** Shared by compatible installations. Change the version when the store contract breaks. */
export const catalogStore = Symbol.for("intlstack.catalog.v1");

/** Internal part of a catalog that owns its downloads. */
export type StoredCatalog<Locale extends string> = {
	readonly [catalogStore]: MessageStore<Locale>;
};

/**
 * Separate installations can share downloads when their storage contracts match.
 * @param catalog - Catalog supplied by the application
 * @returns Its validated message store
 */
export function storeOf<Locale extends string>(
	catalog: StoredCatalog<Locale>,
): MessageStore<Locale> {
	const store = catalog[catalogStore];
	const methods = ["get", "has", "load", "invalidate", "revision"] as const;
	const { names = [] } = store ?? {};
	if (
		typeof store?.included === "boolean" &&
		Array.isArray(names) &&
		names.every((name) => typeof name === "string") &&
		methods.every((key) => typeof store[key] === "function")
	)
		return store;
	throw new IntlstackError("INVALID_VALUE", {
		detail: "incompatible catalog",
	});
}
