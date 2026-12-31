import type { Behaviour, Config } from "../config/config.types.ts";
import type { LocaleChain } from "../locales/fallback-chain.ts";
import type { Bundles } from "../messages/catalogs/bundles.ts";
import { findMessage, ownEntry } from "../messages/catalogs/find-message.ts";
import {
	type MessageStore,
	snapshot,
} from "../messages/catalogs/message-store.ts";
import type {
	Messages,
	MessageKey,
} from "../messages/catalogs/messages.types.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { Snapshot } from "./state.types.ts";

/**
 * Fill gaps without copying already complete groups or mutating a catalog.
 * @param active - Higher-priority messages
 * @param fallback - The next language's messages
 * @param root - Higher-priority tree for dotted lookups across groups
 * @param prefix - Path to the current group
 * @returns A tree for reading raw messages only
 */
function fillMissing(
	active: Messages | undefined,
	fallback?: Messages,
	root = active,
	prefix = "",
): Messages {
	if (!fallback || !root) return active ?? fallback ?? {};
	const additions: [string, Messages | string][] = [];
	const base = active ?? fallback;
	for (const [key, value] of Object.entries(fallback)) {
		const current = active && ownEntry(active, key);
		if (typeof current === "string") continue;
		const path = prefix + key;
		// A literal "cart.title" may already supply a nested fallback, or vice versa.
		const next =
			typeof value === "object"
				? fillMissing(current, value, root, `${path}.`)
				: (current ?? findMessage(root, path) ?? value);
		if (next !== (active ? current : value)) additions.push([key, next]);
	}

	return additions.length
		? { ...base, ...Object.fromEntries(additions) }
		: base;
}

/** Keep a pending language and the promise shared by its callers together. */
export type LocaleRequest<Locale extends string> = {
	readonly locale: Locale;
	readonly done: Promise<void>;
};

/** Internal state used to build one translator. */
export type LocaleState<Locale extends string> = {
	readonly bundles: Bundles<Locale>;
	readonly messages: MessageStore<Locale>;
	readonly chain: LocaleChain<Locale>;
	readonly request?: LocaleRequest<Locale> | undefined;
};

/** The public snapshot stays stable until the instance publishes a new value. */
type Published<Locale extends string, Source> = LocaleState<Locale> & {
	readonly loaded: ReturnType<typeof snapshot<Locale>>;
	readonly revision: number;
	readonly view: Snapshot<Locale, MessageKey<Source>, Source>;
	readonly viewFor: (
		pending?: Locale,
	) => Snapshot<Locale, MessageKey<Source>, Source>;
};

/**
 * Capture the messages available now so a later download cannot change a saved translator.
 *
 * @param config - Formatting and error handling shared by the app
 * @param state - Active language, pending request and registered messages
 * @param timeZone - Validated reader time zone
 * @param previous - Preserve the published messages when only the time zone changes
 * @returns The public snapshot and the private state that produced it
 */
export function createSnapshot<Locale extends string, Source>(
	config: Config<Locale>,
	state: LocaleState<Locale>,
	timeZone: string | undefined,
	previous?: Published<Locale, Source>,
): Published<Locale, Source> {
	const { messages, bundles, chain, request } = state;
	const [locale] = chain;

	// Other readers can warm the shared store later. Readiness belongs to this particular view.
	const ready = messages.has(chain);
	// During initial loading a missing text can still arrive. Report other errors immediately.
	const onError: Behaviour["onError"] | undefined =
		request && !ready
			? (error, context) => {
					if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
				}
			: undefined;
	const loaded = previous?.loaded ?? snapshot(messages, chain);
	const t = translatorFor<Locale, MessageKey<Source>>(
		{ config, locale, messages: loaded, onError },
		chain,
		timeZone,
	);
	// Keep the original language of each text for plural selection in t().
	let resolved: Messages | undefined;
	const viewFor = (pending?: Locale) =>
		Object.freeze({
			locale,
			timeZone,
			pending,
			t,
			get messages() {
				if (resolved) return resolved;
				let tree = loaded[locale] ?? {};
				for (const next of chain.slice(1))
					tree = fillMissing(tree, loaded[next]);
				resolved = tree;
				return tree;
			},
		});
	return {
		messages,
		bundles,
		chain,
		loaded,
		revision: previous?.revision ?? messages.revision(chain),
		view: viewFor(request?.locale),
		viewFor,
		request,
	};
}
