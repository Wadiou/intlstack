import type { Behaviour, Config } from "../config/config.types.ts";
import type { LocaleChain } from "../locales/fallback-chain.ts";
import type { Bundles } from "../messages/catalogs/bundles.ts";
import {
	type MessageStore,
	captureMessages,
} from "../messages/catalogs/message-store.ts";
import type {
	Messages,
	MessageKey,
} from "../messages/catalogs/messages.types.ts";
import { resolveMessages } from "../messages/catalogs/resolve-messages.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { Snapshot } from "./state.types.ts";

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
	readonly revision: number;
	readonly initializing: boolean;
	readonly snapshot: Snapshot<Locale, MessageKey<Source>, Source>;
	readonly withRequest: (
		request?: LocaleRequest<Locale>,
	) => Published<Locale, Source>;
	readonly forTimeZone: (
		zone: string | undefined,
		request?: LocaleRequest<Locale>,
	) => Published<Locale, Source>;
};

/**
 * Capture a locale once. A time zone changes formatting, while pending requests only change status.
 * @param config - Formatting and error handling shared by the app
 * @param state - Active language, initial request and registered messages
 * @param timeZone - Validated reader time zone
 * @returns The public snapshot and the private state that produced it
 */
export function createSnapshot<Locale extends string, Source>(
	config: Config<Locale>,
	state: LocaleState<Locale>,
	timeZone: string | undefined,
): Published<Locale, Source> {
	const { messages, bundles, chain } = state;
	const [locale] = chain;
	const loaded = captureMessages(messages, chain);
	const revision = messages.revision(chain);
	let resolved: Messages | undefined;

	// Only the initial snapshot can be published before its own messages arrive.
	const initializing = !!state.request;
	const onError: Behaviour["onError"] | undefined = initializing
		? (error, context) => {
				if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
			}
		: undefined;

	const forTimeZone = (
		zone: string | undefined,
		pending?: LocaleRequest<Locale>,
	) => {
		const t = translatorFor<Locale, MessageKey<Source>>(
			{ config, locale, messages: loaded, onError },
			chain,
			zone,
		);
		const withRequest = (
			request?: LocaleRequest<Locale>,
		): Published<Locale, Source> => ({
			messages,
			bundles,
			chain,
			revision,
			initializing,
			request,
			forTimeZone,
			withRequest,
			snapshot: Object.freeze({
				locale,
				timeZone: zone,
				pending: request?.locale,
				t,
				get messages() {
					return (resolved ??= resolveMessages(loaded, chain));
				},
			}),
		});
		return withRequest(pending);
	};

	return forTimeZone(timeZone, state.request);
}
