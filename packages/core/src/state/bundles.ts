import { IntlstackError } from "../core/errors/intlstack-error.ts";
import {
	bundleStore,
	type Bundles,
	overlaps,
} from "../messages/catalogs/bundles.ts";
import { ownEntry } from "../messages/catalogs/find-message.ts";
import {
	storeOf,
	type MessageStore,
} from "../messages/catalogs/message-store.ts";
import type { LocaleState } from "./snapshot.ts";
import type { Store } from "./store.ts";

/**
 * Only inspect available roots. Lazy languages are checked again on activation.
 * @param base - Original catalog
 * @param names - Names reserved by the application
 * @param locales - Languages to inspect
 * @returns The first conflicting namespace error, if any
 */
export function bundleConflict<Locale extends string>(
	base: MessageStore<Locale>,
	names: readonly string[],
	locales: readonly Locale[],
) {
	if (!names.length) return;
	for (const locale of locales) {
		const keys = base.names ?? Object.keys(base.get(locale) ?? {});
		const detail = names.find((name) => overlaps(name, keys));
		if (detail !== undefined)
			return new IntlstackError("DUPLICATE_BUNDLE", { detail });
	}
}

/**
 * Check the entire batch before starting any loaders. Another route can claim a name
 * while this one downloads, so the same check also runs before publication.
 *
 * @param registered - Names visible on the instance
 * @param requested - Catalogs captured at the start of the call
 * @param base - Original shared messages
 * @param locales - All configured languages
 * @returns Only stores for namespaces that are still missing
 */
function missingBundles<Locale extends string>(
	registered: Bundles<Locale>,
	requested: readonly [string, Bundles<Locale>[string]][],
	base: MessageStore<Locale>,
	locales: readonly Locale[],
): MessageStore<Locale>[] {
	const names = Object.keys(registered);
	const missing: MessageStore<Locale>[] = [];
	for (const [name, catalog] of requested) {
		const previous = ownEntry(registered, name);
		if (previous === catalog) continue;
		if (overlaps(name, names)) {
			throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
		}

		names.push(name);
		missing.push(storeOf(catalog));
	}

	if (missing.length) {
		const conflict = bundleConflict(base, names, locales);
		if (conflict) throw conflict;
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
function waitForBundles<Locale extends string>(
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

/**
 * Register one batch on a live instance.
 * @param state - Active language and pending switches
 * @param base - Original shared catalog
 * @param locales - Configured languages
 * @param parts - Names and catalogs supplied by this call
 * @param publish - Replace the snapshot synchronously once all groups are ready
 * @returns A promise that resolves after registration
 */
export async function registerBundles<Locale extends string>(
	state: Pick<Store<LocaleState<Locale>>, "get" | "subscribe">,
	base: MessageStore<Locale>,
	locales: readonly Locale[],
	parts: Bundles<Locale>,
	publish: (next: LocaleState<Locale>) => void,
): Promise<void> {
	// Capture the names now so the same catalogs are loaded and registered.
	const requested = Object.entries(parts);
	// Every await can change the language or let another route claim a name.
	while (true) {
		const current = state.get();
		const missing = missingBundles<Locale>(
			current.bundles,
			requested,
			base,
			locales,
		);
		if (!missing.length) break;
		const chain = current.request ? undefined : current.chain;
		if (!chain || !missing.every((store) => store.has(chain))) {
			await waitForBundles(state.subscribe, missing, chain);
			continue;
		}

		// Check and publish in one turn. A failed batch never exposes partial groups.
		const bundles = {
			...current.bundles,
			...Object.fromEntries(requested),
		};
		const messages = bundleStore<Locale>(bundles, base);
		publish({ bundles, messages, chain });
		break;
	}
}
