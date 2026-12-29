import type { Behaviour, Config } from "../config/config.types.ts";
import type { LocaleChain } from "../locales/fallback-chain.ts";
import type { MessageKey } from "../messages/catalogs/catalogs.types.ts";
import {
	type MessageStore,
	snapshot,
} from "../messages/catalogs/message-store.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { Snapshot } from "./state.types.ts";

/** Keep a pending language and the promise shared by its callers together. */
export type LocaleRequest<Locale extends string> = {
	readonly locale: Locale;
	readonly done: Promise<void>;
};

/**
 * Capture the messages available now so a later download cannot change a saved translator.
 *
 * @param config - Formatting and error handling shared by the app
 * @param store - Messages visible to this instance
 * @param chain - The active locale and its ordered fallbacks
 * @param timeZone - Validated reader time zone
 * @param request - The language switch in progress, if any
 * @returns The public snapshot and the private state that produced it
 */
export function createSnapshot<Locale extends string, Source>(
	config: Config<Locale>,
	store: MessageStore<Locale>,
	chain: LocaleChain<Locale>,
	timeZone: string | undefined,
	request?: LocaleRequest<Locale>,
) {
	const [locale] = chain;

	// Other readers can warm the shared store later. Readiness belongs to this particular view.
	const ready = store.has(chain);
	// During initial loading a missing text can still arrive. Report other errors immediately.
	const onError: Behaviour["onError"] | undefined =
		request && !ready
			? (error, context) => {
					if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
				}
			: undefined;
	const t = translatorFor<Locale, MessageKey<Source>>(
		{ config, locale, messages: snapshot(store, chain), onError },
		chain,
		timeZone,
	);
	const view: Snapshot<Locale, MessageKey<Source>, Source> = Object.freeze({
		locale,
		timeZone,
		pending: request?.locale,
		t,
	});
	return { chain, ready, view, request };
}
