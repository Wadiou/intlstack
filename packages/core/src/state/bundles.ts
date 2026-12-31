import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Bundles } from "../messages/catalogs/bundles.ts";
import { ownEntry } from "../messages/catalogs/find-message.ts";
import {
	catalogStore,
	type MessageStore,
} from "../messages/catalogs/message-store.ts";

/** A store and the names used to build it always change together. */
export type BundleRegistry<Locale extends string> = {
	readonly bundles: Bundles<Locale>;
	readonly messages: MessageStore<Locale>;
};

/**
 * Check the entire batch before starting any loaders. Another route can claim a name
 * while this one downloads, so the same check also runs before publication.
 *
 * @param registered - Names visible on the instance
 * @param requested - Catalogs captured at the start of the call
 * @param base - Original shared messages
 * @param defaultLocale - Language defining the root keys
 * @returns Only stores for namespaces that are still missing
 */
export function missingBundles<Locale extends string>(
	registered: Bundles<Locale>,
	requested: readonly [string, Bundles<Locale>[string]][],
	base: MessageStore<Locale>,
	defaultLocale: Locale,
): MessageStore<Locale>[] {
	const root = base.get(defaultLocale) ?? {};
	const missing: MessageStore<Locale>[] = [];
	for (const [name, catalog] of requested) {
		const previous = ownEntry(registered, name);
		if (previous === catalog) continue;
		if (previous || ownEntry(root, name) !== undefined) {
			throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
		}

		missing.push(catalog[catalogStore]);
	}

	return missing;
}

/**
 * A locale switch or competing registration can make a download obsolete.
 * Subscribe before invoking loaders because they can change the store synchronously.
 * @param subscribe - Listen for a new snapshot of this instance
 * @param stores - Catalogs still missing from the instance
 * @param chain - Current fallback chain, absent while a switch is pending
 * @returns A wait that ends on either a state change or download completion
 */
export function waitForBundles<Locale extends string>(
	subscribe: (listener: () => void) => () => void,
	stores: readonly MessageStore<Locale>[],
	chain: readonly Locale[] | undefined,
): Promise<unknown> {
	let unsubscribe: () => void;
	// oxlint-disable-next-line promise/avoid-new -- the store has a callback subscription
	const changed = new Promise<void>((resolve) => {
		unsubscribe = subscribe(resolve);
	});
	const ready = chain
		? Promise.race([
				changed,
				Promise.all(stores.map((store) => store.load(chain))),
			])
		: changed;
	return ready.finally(() => unsubscribe());
}
