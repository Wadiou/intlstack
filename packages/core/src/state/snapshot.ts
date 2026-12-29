import type { Behaviour, Config } from "../config/config.types.ts";
import type { LocaleChain } from "../locales/fallback-chain.ts";
import type { MessageKey } from "../messages/catalogs/catalogs.types.ts";
import {
	type MessageStore,
	snapshot,
} from "../messages/catalogs/message-store.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { Snapshot } from "./state.types.ts";

/**
 * Capture the messages available now so a later download cannot change a saved translator.
 *
 * @param config - Formatting and error handling shared by the app
 * @param store - Messages visible to this instance
 * @param chain - The active locale and its ordered fallbacks
 * @param timeZone - Validated reader time zone
 * @param pending - Locale being downloaded, if any
 * @returns The immutable value read by subscribers
 */
export function createSnapshot<Locale extends string, Source>(
	config: Config<Locale>,
	store: MessageStore<Locale>,
	chain: LocaleChain<Locale>,
	timeZone: string | undefined,
	pending?: Locale,
): Snapshot<Locale, MessageKey<Source>, Source> {
	const [locale] = chain;
	// During initial loading a missing text can still arrive. Report other errors immediately.
	const onError: Behaviour["onError"] | undefined =
		pending && !store.has(chain)
			? (error, context) => {
					if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
				}
			: undefined;
	const t = translatorFor<Locale, MessageKey<Source>>(
		{ config, locale, messages: snapshot(store, chain), onError },
		chain,
		timeZone,
	);
	return Object.freeze({ locale, timeZone, pending, t });
}
