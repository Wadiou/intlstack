import type { Behaviour, Config } from "../config/config.types.ts";
import type { LocaleChain } from "../locales/fallback-chain.ts";
import type { MessageKey } from "../messages/catalogs/catalogs.types.ts";
import { snapshot } from "../messages/catalogs/message-store.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { BundleRegistry } from "./bundles.ts";
import type { Snapshot } from "./state.types.ts";

/** Keep a pending language and the promise shared by its callers together. */
export type LocaleRequest<Locale extends string> = {
	readonly locale: Locale;
	readonly done: Promise<void>;
};

/** Internal state used to build one translator. */
export type LocaleState<Locale extends string> = BundleRegistry<Locale> & {
	readonly chain: LocaleChain<Locale>;
	readonly request?: LocaleRequest<Locale> | undefined;
};

/** The public snapshot stays stable until the instance publishes a new value. */
type Published<Locale extends string, Source> = LocaleState<Locale> & {
	readonly ready: boolean;
	readonly view: Snapshot<Locale, MessageKey<Source>, Source>;
};

/**
 * Capture the messages available now so a later download cannot change a saved translator.
 *
 * @param config - Formatting and error handling shared by the app
 * @param state - Active language, pending request and registered messages
 * @param timeZone - Validated reader time zone
 * @returns The public snapshot and the private state that produced it
 */
export function createSnapshot<Locale extends string, Source>(
	config: Config<Locale>,
	state: LocaleState<Locale>,
	timeZone: string | undefined,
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
	const loaded = snapshot(messages, chain);
	const t = translatorFor<Locale, MessageKey<Source>>(
		{ config, locale, messages: loaded, onError },
		chain,
		timeZone,
	);
	const view: Snapshot<Locale, MessageKey<Source>, Source> = Object.freeze({
		locale,
		timeZone,
		pending: request?.locale,
		messages: loaded[locale] ?? {},
		t,
	});
	return { messages, bundles, chain, ready, view, request };
}
