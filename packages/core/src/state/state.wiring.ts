import { readerTimeZone } from "../config/reader-time-zone.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain, type LocaleChain } from "../locales/fallback-chain.ts";
import { bundleStore, type Bundles } from "../messages/catalogs/bundles.ts";
import {
	storeOf,
	createMessageStore,
} from "../messages/catalogs/message-store.ts";
import type {
	MessageSources,
	SourceFrom,
} from "../messages/catalogs/sources.types.ts";
import { bundleConflict, missingBundles, waitForBundles } from "./bundles.ts";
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

	const first = fallbackChain<Locale>(
		config,
		options.locale ?? config.defaultLocale,
	);
	const zoneOf = (locale: Locale, timeZone?: string) =>
		readerTimeZone(config, { locale, timeZone });
	const snapshotFor = (
		current: LocaleState<Locale>,
		timeZone: string | undefined,
	) => createSnapshot<Locale, Source>(config, current, timeZone);

	const activate = (chain: LocaleChain<Locale>) => {
		const current = state.get();
		const conflict = bundleConflict(base, Object.keys(current.bundles), chain);
		if (conflict) {
			if (current.request)
				state.set({ ...current, request: undefined, view: current.viewFor() });
			config.onError(conflict, { key: undefined, locale: chain[0] });
			return;
		}

		state.set(
			snapshotFor({ ...current, chain, request: undefined }, app.timeZone),
		);
	};

	const startRequest = (chain: LocaleChain<Locale>): LocaleRequest<Locale> => {
		const [locale] = chain;
		// Publish the request before invoking a loader that might trigger another switch.
		const complete = async () => {
			await Promise.resolve();
			if (state.get().request !== request) return;
			try {
				await state.get().messages.load(chain);
			} catch (error) {
				if (state.get().request !== request) return;
				// Clear pending before user code can throw or start a retry.
				activate(state.get().chain);
				// A compatible catalog may have its own IntlstackError constructor.
				const failure =
					typeof error === "object" &&
					error !== null &&
					"code" in error &&
					error.code === "LOAD_FAILED"
						? (error as IntlstackError)
						: new IntlstackError("LOAD_FAILED", {
								detail: locale,
								cause: error,
							});
				config.onError(failure, {
					key: undefined,
					locale,
				});
				return;
			}

			// A later request can target the same language. Only this request may publish its result.
			if (state.get().request === request) activate(chain);
		};

		const request = { locale, done: complete() };
		return request;
	};

	const initial = base.has(first) ? undefined : startRequest(first);
	const state = createStore(
		snapshotFor(
			{ bundles: {}, messages: base, chain: first, request: initial },
			zoneOf(first[0], options.timeZone),
		),
	);
	const getSnapshot = () => state.get().view;

	const app: I18n<Locale, Source, AppFormats, Default> = {
		config,
		addBundles: async <const Parts extends Bundles<Locale>>(parts: Parts) => {
			// Capture the names now so the same catalogs are loaded and registered.
			const requested = Object.entries(parts);
			// Every await can change the language or let another route claim a name.
			while (true) {
				const current = state.get();
				const missing = missingBundles<Locale>(
					current.bundles,
					requested,
					base,
					config.locales,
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
				state.set(snapshotFor({ bundles, messages, chain }, app.timeZone));
				break;
			}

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
				const request = startRequest(chain);
				state.set({
					...current,
					request,
					view: current.viewFor(locale),
				});
				return request.done;
			}

			// A different reader may have refreshed part of this chain since publication.
			if (
				locale !== current.view.locale ||
				current.request ||
				current.revision !== current.messages.revision(chain)
			)
				activate(chain);
		},

		setTimeZone: (requested) => {
			const current = state.get();
			const next = zoneOf(app.locale, requested);
			if (next !== app.timeZone)
				state.set(
					createSnapshot<Locale, Source>(config, current, next, current),
				);
		},
	};

	return app;
}
