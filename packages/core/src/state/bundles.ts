import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { bundleStore, type Bundles } from "../messages/catalogs/bundles.ts";
import { ownEntry } from "../messages/catalogs/find-message.ts";
import type { MessageStore } from "../messages/catalogs/message-store.ts";

/** A store and the names used to build it always change together. */
export type BundleRegistry<Locale extends string> = {
	readonly bundles: Bundles<Locale>;
	readonly messages: MessageStore<Locale>;
};

/**
 * Prepare an instance's next registry without mutating the current one or the shared base.
 *
 * @param base - Store used by the instance before any additions
 * @param defaultLocale - Language defining the root keys
 * @param registered - Names visible at publication time
 * @param requested - Names captured before loading started
 * @returns The complete replacement, or undefined for a repeat registration
 */
export function registerBundles<Locale extends string>(
	base: MessageStore<Locale>,
	defaultLocale: Locale,
	registered: Bundles<Locale>,
	requested: readonly [string, Bundles<Locale>[string]][],
): BundleRegistry<Locale> | undefined {
	// Check at publication time. Another route may have claimed a name during loading.
	const root = base.get(defaultLocale) ?? {};
	let changed = false;
	for (const [name, catalog] of requested) {
		const previous = ownEntry(registered, name);
		if (previous === catalog) continue;
		if (previous || ownEntry(root, name) !== undefined) {
			throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
		}

		changed = true;
	}

	// Revisiting the same route should preserve the current translator and its subscribers.
	if (!changed) return;
	const bundles = { ...registered, ...Object.fromEntries(requested) };
	return { bundles, messages: bundleStore(bundles, base) };
}
