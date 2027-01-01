import { readerTimeZone } from "../config/reader-time-zone.ts";
import { asLoadError } from "../core/errors/as-intlstack-error.ts";
import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain, type LocaleChain } from "../locales/fallback-chain.ts";
import { bundleConflict, type Bundles } from "../messages/catalogs/bundles.ts";
import { storeOf } from "../messages/catalogs/catalog-store.ts";
import { createMessageStore } from "../messages/catalogs/message-store.ts";
import type {
	MessageSources,
	SourceFrom,
} from "../messages/catalogs/sources.types.ts";
import { registerBundles } from "./bundles.ts";
import {
	createSnapshot,
	type LocaleRequest,
	type LocaleState,
} from "./snapshot.ts";
import type { I18n, I18nOptions, WithBundles } from "./state.types.ts";
import { createStore } from "./store.ts";

/**
 * Create an instance that tracks the current language, messages and time zone.
 *
 * **Details**
 *
 * A language is downloaded when it is first needed, with those it falls back to, and then kept. The old texts stay
 * on the screen in the meantime. When the app starts in a language that has to be downloaded, the texts there are
 * shown until it arrives, and `await i18n.setLocale(...)` with that language waits for it.
 *
 * On a server, make one instance per request. Pass the same catalog to share downloads.
 * Each instance keeps its own locale, pending change and subscribers.
 *
 * **Example** (English is there, French is downloaded when a reader chooses it)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const i18n = createI18n({
 * 	config,
 * 	messages: {
 * 		en: { title: "Shop" },
 * 		fr: async () => ({ title: "Boutique" }),
 * 	},
 * });
 *
 * i18n.t("title"); // => "Shop"
 * await i18n.setLocale("fr");
 * i18n.t("title"); // => "Boutique"
 * ```
 *
 * @param options - A catalog or a config and messages, plus the initial language
 * @returns The state. The keys of `t` are typed by the messages of the default language
 */
export function createI18n<
	Locale extends string,
	Default extends Locale,
	const Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
>(
	options: I18nOptions<Locale, Default, Sources, AppFormats>,
): I18n<Locale, SourceFrom<Default, Sources>, AppFormats, Default> {
	/** Default messages before adding further namespaces. */
	type Source = SourceFrom<Default, Sources>;
	const config = options.config ?? options.catalog.config;

	// Downloads belong to the catalog. Each instance owns its additional namespaces.
	const base = options.config
		? createMessageStore<Locale>(config.locales, options.messages)
		: storeOf(options.catalog);

	const initialChain = fallbackChain<Locale>(
		config,
		options.locale ?? config.defaultLocale,
	);
	const resolveTimeZone = (locale: Locale, timeZone?: string) =>
		readerTimeZone(config, { locale, timeZone });
	const publish = (next: LocaleState<Locale>) => {
		state.set(
			createSnapshot<Locale, Source>(config, next, getSnapshot().timeZone),
		);
	};

	const finishSwitch = (
		chain: LocaleChain<Locale>,
		failure?: IntlstackError,
	) => {
		const current = state.get();
		const error =
			failure ?? bundleConflict(base, Object.keys(current.bundles), chain);
		// A failed switch leaves the active texts untouched. At startup there is no previous translator.
		if (!error || current.initializing) {
			publish({
				messages: current.messages,
				bundles: current.bundles,
				chain: error ? current.chain : chain,
			});
		} else if (current.request) state.set(current.withRequest());

		// Clear pending before a user hook can throw or start a retry.
		if (error) config.onError(error, { key: undefined, locale: chain[0] });
	};

	const startLocaleRequest = (
		chain: LocaleChain<Locale>,
	): LocaleRequest<Locale> => {
		const [locale] = chain;
		// Publish the request before invoking a loader that might trigger another switch.
		const complete = async () => {
			await Promise.resolve();
			if (state.get().request !== request) return;
			let failure: IntlstackError | undefined;
			try {
				await state.get().messages.load(chain);
			} catch (error) {
				failure = asLoadError(error, locale);
			}

			// A later request may target the same language. Only the current request can publish.
			if (state.get().request === request) finishSwitch(chain, failure);
		};

		const request = { locale, done: complete() };
		return request;
	};

	const initial = base.has(initialChain)
		? undefined
		: startLocaleRequest(initialChain);
	const state = createStore(
		createSnapshot<Locale, Source>(
			config,
			{ bundles: {}, messages: base, chain: initialChain, request: initial },
			resolveTimeZone(initialChain[0], options.timeZone),
		),
	);
	const getSnapshot = () => state.get().snapshot;

	const app: I18n<Locale, Source, AppFormats, Default> = {
		config,
		addBundles: async <const Parts extends Bundles<Locale>>(parts: Parts) => {
			await registerBundles<Locale>(
				state,
				base,
				config.locales,
				parts,
				publish,
			);

			// Only the returned reference exposes the newly available keys to TypeScript.
			return app as WithBundles<Locale, Source, AppFormats, Default, Parts>;
		},

		get t() {
			return getSnapshot().t;
		},
		get locale() {
			return getSnapshot().locale;
		},
		get pending() {
			return getSnapshot().pending;
		},
		get timeZone() {
			return getSnapshot().timeZone;
		},

		getSnapshot,
		subscribe: state.subscribe,

		setLocale: async (requested) => {
			// Resolve regional variants before comparing requests for the same language.
			const chain = fallbackChain<Locale>(config, requested);
			const [locale] = chain;

			const current = state.get();
			if (current.request?.locale === locale) return current.request.done;

			if (!current.messages.has(chain)) {
				// Keep the translator stable so only pending-state consumers update.
				const request = startLocaleRequest(chain);
				state.set(current.withRequest(request));
				return request.done;
			}

			// A different reader may have refreshed part of this chain since publication.
			if (
				locale !== current.snapshot.locale ||
				current.request ||
				current.revision !== current.messages.revision(chain)
			)
				finishSwitch(chain);
		},

		setTimeZone: (requested) => {
			const next = resolveTimeZone(app.locale, requested);
			// Validation can call onError, which may have changed the active locale.
			const current = state.get();
			if (next !== current.snapshot.timeZone)
				state.set(current.forTimeZone(next, current.request));
		},
	};

	return app;
}
