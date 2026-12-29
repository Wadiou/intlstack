import { readerTimeZone } from "../config/reader-time-zone.ts";
import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain, type LocaleChain } from "../locales/fallback-chain.ts";
import {
	bundleStore,
	type Bundles,
	type BundleTree,
} from "../messages/catalogs/bundles.ts";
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
import type { I18n, I18nOptions } from "./state.types.ts";
import { createStore } from "./store.ts";

/**
 * Creates the language state of an app: what the language is, and how to change it.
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

	// The messages of each locale: those already here, and how to download the others.
	const base = options.config
		? createMessageStore<Locale>(config.locales, options.messages)
		: options.catalog[catalogStore];

	let messages = base;
	const register = createBundleRegistry<Locale>(base, config.defaultLocale);

	let active = fallbackChain<Locale>(
		config,
		options.locale ?? config.defaultLocale,
	);
	let ready = messages.has(active);
	const zoneOf = (timeZone: string | undefined) =>
		readerTimeZone(config, { locale: active[0], timeZone });
	const snapshotFor = (timeZone: string | undefined, pending?: Locale) =>
		createSnapshot<Locale, Source>(config, messages, active, timeZone, pending);
	const state = createStore(
		snapshotFor(zoneOf(options.timeZone), ready ? undefined : active[0]),
	);
	const changes = createLocaleChanges(() =>
		state.get().pending ? undefined : active,
	);

	// The download of the `pending` locale.
	let loading: Promise<void> | undefined;

	const show = (chain: LocaleChain<Locale>) => {
		active = chain;
		ready = messages.has(active);
		changes.advance();
		state.set(snapshotFor(app.timeZone));
	};

	// Downloads a locale, then shows it.
	const loadThenShow = async (chain: LocaleChain<Locale>): Promise<void> => {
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
			target = active;
		}

		if (changes.isCurrent(request)) show(target);
	};

	// Starts a download, and keeps the old locale until it ends:
	// { locale: "en", pending: undefined } => { locale: "en", pending: "fr" }
	const load = (chain: LocaleChain<Locale>): Promise<void> => {
		loading = loadThenShow(chain);

		state.set(Object.freeze({ ...state.get(), pending: chain[0] }));

		return loading;
	};

	// ---- What the app uses ----

	const app: I18n<Locale, Source, AppFormats, Default> = {
		config,
		addBundles: async <const Parts extends Bundles<Locale>>(parts: Parts) => {
			const requested = { ...parts };
			const additions = bundleStore<Locale>(requested);
			await changes.whenReady(additions, () => {
				const updated = register(requested);
				if (!updated) return;
				messages = updated;
				state.set(snapshotFor(app.timeZone));
			});
			return app as I18n<
				Locale,
				Source & BundleTree<Parts, Default>,
				AppFormats,
				Default
			>;
		},

		// Getters, so `i18n.locale` is always the current one.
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

		// For adapters, such as React.
		getSnapshot: state.get,
		subscribe: state.subscribe,

		setLocale: async (requested) => {
			// "fr-BE" => "fr"
			const chain = fallbackChain<Locale>(config, requested);
			const [locale] = chain;

			// Already being downloaded: waits for that download.
			if (locale === app.pending) return loading;

			// Not loaded yet: downloads it.
			if (!messages.has(chain)) return load(chain);

			// Loaded: shows it. When it is the current one, this only cancels the download of another.
			if (!ready || locale !== app.locale || app.pending) show(chain);
		},

		setTimeZone: (requested) => {
			const { timeZone, pending } = state.get();
			const next = zoneOf(requested);
			if (next !== timeZone) state.set(snapshotFor(next, pending));
		},
	};
	// The first locale can need a download too.
	if (!ready) void load(active);
	return app;
}
