import { readerTimeZone } from "../config/reader-time-zone.ts";
import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain, type LocaleChain } from "../locales/fallback-chain.ts";
import { bundleStore, type Bundles } from "../messages/catalogs/bundles.ts";
import {
	catalogStore,
	createMessageStore,
} from "../messages/catalogs/message-store.ts";
import type {
	MessageSources,
	SourceFrom,
} from "../messages/catalogs/sources.types.ts";
import { createBundleRegistry } from "./bundles.ts";
import { createLocaleChanges } from "./locale-changes.ts";
import { createSnapshot } from "./snapshot.ts";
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
		: options.catalog[catalogStore];

	let messages = base;
	const register = createBundleRegistry<Locale>(base, config.defaultLocale);

	let activeChain = fallbackChain<Locale>(
		config,
		options.locale ?? config.defaultLocale,
	);
	// A shared download can finish elsewhere while this snapshot still shows fallback text.
	let snapshotReady = messages.has(activeChain);
	const resolveZone = (timeZone: string | undefined) =>
		readerTimeZone(config, { locale: activeChain[0], timeZone });
	const snapshotFor = (timeZone: string | undefined, pending?: Locale) =>
		createSnapshot<Locale, Source>(
			config,
			messages,
			activeChain,
			timeZone,
			pending,
		);
	const state = createStore(
		snapshotFor(
			resolveZone(options.timeZone),
			snapshotReady ? undefined : activeChain[0],
		),
	);
	const changes = createLocaleChanges(() =>
		state.get().pending ? undefined : activeChain,
	);

	// Repeated requests for the pending locale must await the same switch.
	let pendingLoad: Promise<void> | undefined;

	const activate = (chain: LocaleChain<Locale>) => {
		activeChain = chain;
		snapshotReady = messages.has(activeChain);
		changes.advance();
		state.set(snapshotFor(app.timeZone));
	};

	// Keep the visible language until the whole fallback chain has loaded.
	const loadAndActivate = async (chain: LocaleChain<Locale>): Promise<void> => {
		const [locale] = chain;
		const request = changes.advance();
		let target = chain;
		try {
			await messages.load(chain);
		} catch (error) {
			if (!changes.isCurrent(request)) return;
			config.onError(asIntlstackError(error, locale), {
				key: undefined,
				locale,
			});
			target = activeChain;
		}

		// The error handler can itself select another locale. Check again before publishing.
		if (changes.isCurrent(request)) activate(target);
	};

	// Keep the translator identity stable so only pending-state consumers need to update.
	const load = (chain: LocaleChain<Locale>): Promise<void> => {
		pendingLoad = loadAndActivate(chain);

		state.set(Object.freeze({ ...state.get(), pending: chain[0] }));

		return pendingLoad;
	};

	const app: I18n<Locale, Source, AppFormats, Default> = {
		config,
		addBundles: async <const Parts extends Bundles<Locale>>(parts: Parts) => {
			// Capture the names now so the same catalogs are loaded and registered.
			const requested = { ...parts };
			const additions = bundleStore<Locale>(requested);
			await changes.whenReady(additions, () => {
				const updated = register(requested);
				if (!updated) return;
				messages = updated;
				state.set(snapshotFor(app.timeZone));
			});
			// Only the returned reference exposes the newly available keys to TypeScript.
			return app as WithBundles<Locale, Source, AppFormats, Default, Parts>;
		},

		get t() {
			return state.get().t;
		},
		get locale() {
			return state.get().locale;
		},
		get pending() {
			return state.get().pending;
		},
		get timeZone() {
			return state.get().timeZone;
		},

		getSnapshot: state.get,
		subscribe: state.subscribe,

		setLocale: async (requested) => {
			// Resolve regional variants before comparing requests for the same language.
			const chain = fallbackChain<Locale>(config, requested);
			const [locale] = chain;

			if (locale === app.pending) return pendingLoad;

			if (!messages.has(chain)) return load(chain);

			// Reselecting the visible locale cancels a pending switch or refreshes a failed start.
			if (!snapshotReady || locale !== app.locale || app.pending)
				activate(chain);
		},

		setTimeZone: (requested) => {
			const { timeZone, pending } = state.get();
			const next = resolveZone(requested);
			if (next !== timeZone) state.set(snapshotFor(next, pending));
		},
	};

	// Start after constructing the instance so an immediate setLocale can join this request.
	if (!snapshotReady) void load(activeChain);
	return app;
}
