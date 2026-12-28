import type { Behaviour } from "../config/config.types.ts";
import { readerTimeZone } from "../config/reader-time-zone.ts";
import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import {
	bundleStore,
	type Bundles,
	type BundleTree,
} from "../messages/catalogs/bundles.ts";
import type { MessageKey } from "../messages/catalogs/catalogs.types.ts";
import { ownEntry } from "../messages/catalogs/find-message.ts";
import {
	catalogStore,
	createMessageStore,
	snapshot,
} from "../messages/catalogs/message-store.ts";
import type {
	MessageSources,
	SourceFrom,
} from "../messages/catalogs/sources.types.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import type { I18n, I18nOptions, Snapshot } from "./state.types.ts";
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
	/** The keys of the app. */
	type Key = MessageKey<SourceFrom<Default, Sources>>;
	const config = options.config ?? options.catalog.config;

	// The messages of each locale: those already here, and how to download the others.
	const base = options.config
		? createMessageStore<Locale>(config.locales, options.messages)
		: options.catalog[catalogStore];

	let messages = base;
	let bundles: Bundles<Locale> = {};

	// ---- Helpers ----

	// The locale, then those it falls back to: "fr-CA" => ["fr-CA", "fr", "en"]
	const chainOf = (locale: string) => fallbackChain<Locale>(config, locale);

	// The closest locale that the app has: "fr-BE" => "fr"
	const closest = (locale: string) =>
		chainOf(locale)[0] ?? config.defaultLocale;

	// False when a locale of the chain still has to be downloaded.
	const isLoaded = (locale: Locale) => messages.has(chainOf(locale));

	// Creates `t` for a locale and a time zone, with the messages loaded so far.
	const translate = (
		locale: Locale,
		timeZone: string | undefined,
		onError?: Behaviour["onError"],
	) =>
		translatorFor<Locale, Key>({
			config,
			locale,
			timeZone,
			messages: snapshot(messages, chainOf(locale)),
			onError,
		});

	// ---- The first locale ----

	// Until it is loaded, a missing message is only late, so it is not reported. Other errors are.
	const ignoreMissing: Behaviour["onError"] = (error, context) => {
		if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
	};

	// "en", or the one given in the options.
	const first = closest(options.locale ?? config.defaultLocale);

	// "asia/tokyo" => "Asia/Tokyo". Without one, or with a wrong one, the one of the config.
	const zoneOf = (locale: Locale, timeZone: string | undefined) =>
		readerTimeZone(config, { locale, timeZone });
	const firstZone = zoneOf(first, options.timeZone);

	// The current state: { locale: "en", pending: undefined, timeZone: "Asia/Tokyo", t }
	let ready = isLoaded(first);
	const state = createStore<
		Snapshot<Locale, Key, SourceFrom<Default, Sources>>
	>(
		Object.freeze({
			locale: first,
			pending: undefined,
			timeZone: firstZone,
			t: translate(first, firstZone, ready ? undefined : ignoreMissing),
		}),
	);

	// ---- Changing the locale ----

	// Goes up with each change, so a download knows when a newer change replaced it.
	let changes = 0;

	// The download of the `pending` locale.
	let loading: Promise<void> | undefined;

	// Shows a loaded locale: { locale: "en", pending: "fr" } => { locale: "fr", pending: undefined }
	const show = (locale: Locale) => {
		// Another reader can complete a failed initial download without changing this snapshot.
		ready = isLoaded(locale);
		changes += 1;

		const { timeZone } = state.get();
		state.set(
			Object.freeze({
				locale,
				pending: undefined,
				timeZone,
				t: translate(locale, timeZone),
			}),
		);
	};

	// Downloads a locale, then shows it.
	const loadThenShow = async (locale: Locale): Promise<void> => {
		// Remembers which change this is, such as 1.
		changes += 1;
		const change = changes;

		// Downloads the locale and its fallbacks. An error is kept for later.
		let error: IntlstackError | undefined;
		try {
			await messages.load(chainOf(locale));
		} catch (error_) {
			error = asIntlstackError(error_, locale);
		}

		// `changes` is now 2: another locale was chosen during the download. This one is dropped, with its error.
		if (change !== changes) return;

		// It worked: "fr" is shown.
		if (error === undefined) {
			show(locale);
			return;
		}

		// It failed: the error is reported, and "en" stays. Showing it again clears `pending`.
		config.onError(error, { key: undefined, locale });
		show(state.get().locale);
	};

	// Starts a download, and keeps the old locale until it ends:
	// { locale: "en", pending: undefined } => { locale: "en", pending: "fr" }
	const load = (locale: Locale): Promise<void> => {
		loading = loadThenShow(locale);

		state.set(Object.freeze({ ...state.get(), pending: locale }));

		return loading;
	};

	// The first locale can need a download too.
	if (!ready) void load(first);

	// ---- What the app uses ----

	/** Default messages before adding further namespaces. */
	type Source = SourceFrom<Default, Sources>;
	const app: I18n<Locale, Source, AppFormats, Default> = {
		config,
		addBundles: async <const Parts extends Bundles<Locale>>(parts: Parts) => {
			const requested = { ...parts };
			const additions = bundleStore<Locale>(requested);
			// A switch can start or finish during a download. Publish only for the active locale.
			while (true) {
				const { locale, pending } = state.get();
				const chain = chainOf(locale);
				if (!pending && additions.has(chain)) break;

				// A cancelled switch or an obsolete download may never settle.
				// Wake up on a state change as well and recheck the current chain.
				// oxlint-disable-next-line promise/avoid-new -- bridge the store subscription to the download
				await new Promise<void>((resolve, reject) => {
					const finish = () => {
						stop();
						resolve();
					};

					const stop = state.subscribe(finish);
					if (!pending) {
						additions
							.load(chain)
							.then(finish)
							.catch((error: unknown) => {
								stop();
								reject(error);
							});
					}
				});
			}

			let changed = false;
			const existing = base.get(config.defaultLocale) ?? {};
			for (const [name, catalog] of Object.entries(requested)) {
				const previous = ownEntry(bundles, name);
				if (previous === catalog) continue;
				if (previous || ownEntry(existing, name) !== undefined) {
					throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
				}

				changed = true;
			}

			if (changed) {
				bundles = { ...bundles, ...requested };
				messages = bundleStore(bundles, base);
				show(state.get().locale);
			}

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
			const locale = closest(requested);
			const { locale: current, pending } = state.get();

			// Already being downloaded: waits for that download.
			if (locale === pending) return loading;

			// Not loaded yet: downloads it.
			if (!isLoaded(locale)) return load(locale);

			// Loaded: shows it. When it is the current one, this only cancels the download of another.
			if (!ready || locale !== current || pending !== undefined) show(locale);
		},

		setTimeZone: (requested) => {
			const current = state.get();
			const timeZone = zoneOf(current.locale, requested);
			if (timeZone === current.timeZone) return;

			// The same locale, with `t` for the new zone. A download on its way goes on.
			const onError = ready ? undefined : ignoreMissing;
			state.set(
				Object.freeze({
					...current,
					timeZone,
					t: translate(current.locale, timeZone, onError),
				}),
			);
		},
	};
	return app;
}
