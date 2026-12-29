import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { bundleStore, type Bundles } from "../messages/catalogs/bundles.ts";
import { ownEntry } from "../messages/catalogs/find-message.ts";
import type { MessageStore } from "../messages/catalogs/message-store.ts";

/**
 * Keep namespace ownership local to one instance while sharing catalog downloads.
 *
 * @param base - The original catalog, shared by any number of instances
 * @param defaultLocale - The language that defines the root keys
 * @returns A function that publishes a whole batch or leaves the registry unchanged
 */
export function createBundleRegistry<Locale extends string>(
	base: MessageStore<Locale>,
	defaultLocale: Locale,
) {
	let registered: Bundles<Locale> = {};

	return (requested: Bundles<Locale>): MessageStore<Locale> | undefined => {
		// Check at publication time. Another route may have claimed a name during loading.
		const root = base.get(defaultLocale) ?? {};
		let changed = false;
		for (const [name, catalog] of Object.entries(requested)) {
			const previous = ownEntry(registered, name);
			if (previous === catalog) continue;
			if (previous || ownEntry(root, name) !== undefined) {
				throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
			}

			changed = true;
		}

		// Revisiting the same route should preserve the current translator and its subscribers.
		if (!changed) return;
		registered = { ...registered, ...requested };
		return bundleStore(registered, base);
	};
}
