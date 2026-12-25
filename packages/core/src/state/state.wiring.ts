import type { Behaviour } from "../config/config.types.ts";
import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Formats } from "../formats/styles.types.ts";
import { fallbackChain } from "../locales/fallback-chain.ts";
import type { MessageKey } from "../messages/catalogs/catalogs.types.ts";
import { translatorFor } from "../messages/messages.wiring.ts";
import { createMessageStore } from "./message-store.ts";
import type {
	I18n,
	I18nOptions,
	MessageSources,
	Snapshot,
	SourceFrom,
} from "./state.types.ts";

/**
 * Creates the language state of an app: what the language is, and how to change it.
 *
 * **Details**
 *
 * A language is downloaded when it is first needed, with those it falls back to, and then kept. The old texts stay
 * on the screen in the meantime. When the app starts in a language that has to be downloaded, the texts there are
 * are shown until it arrives, and `await i18n.setLocale(...)` with that language waits for it.
 *
 * On a server, make one for each request, so two readers never share a language.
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
 * @param options - Config, messages, and the language to start in
 * @returns The state. The keys of `t` are typed by the messages of the default language
 */
export function createI18n<
	Locale extends string,
	Default extends Locale,
	const Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
>(
	options: I18nOptions<Locale, Default, Sources, AppFormats>,
): I18n<Locale, SourceFrom<Default, Sources>, AppFormats> {
	/** The keys of the app. */
	type Key = MessageKey<SourceFrom<Default, Sources>>;
	const { config, messages } = options;
	const store = createMessageStore<Locale>(config.locales, messages);
	const listeners = new Set<{ readonly call: () => void }>();

	const closest = (locale: string): Locale =>
		fallbackChain<Locale>(config, locale)[0] ?? config.defaultLocale;
	const isReady = (locale: Locale) => store.has(fallbackChain(config, locale));
	const translate = (locale: Locale, onError?: Behaviour["onError"]) =>
		translatorFor<Locale, Key>({
			config,
			locale,
			messages: store.loaded(),
			onError,
		});

	// While the first language is on its way, a missing text is only late.
	const ignoreMissing: Behaviour["onError"] = (error, context) => {
		if (error.code !== "MISSING_MESSAGE") config.onError(error, context);
	};

	const first = closest(options.locale ?? config.defaultLocale);
	let snapshot: Snapshot<Locale, Key> = Object.freeze({
		locale: first,
		pending: undefined,
		t: translate(first, isReady(first) ? undefined : ignoreMissing),
	});
	// Goes up with each change, so a download can tell that a newer one replaced it.
	let changes = 0;
	let download: Promise<void> | undefined;

	const update = (next: Snapshot<Locale, Key>) => {
		snapshot = Object.freeze(next);
		for (const { call } of listeners) call();
	};
	const show = (locale: Locale) => {
		changes += 1;
		update({ locale, pending: undefined, t: translate(locale) });
	};
	const downloadAndShow = async (locale: Locale): Promise<void> => {
		changes += 1;
		const change = changes;
		let problem: IntlstackError | undefined;
		try {
			await store.load(fallbackChain(config, locale));
		} catch (error) {
			problem = asIntlstackError(error, locale);
		}
		if (change !== changes) return;
		if (problem) config.onError(problem, { key: undefined, locale });
		show(problem ? snapshot.locale : locale);
	};
	const start = (locale: Locale): Promise<void> => {
		download = downloadAndShow(locale);
		update({ ...snapshot, pending: locale });
		return download;
	};

	if (!isReady(first)) void start(first);

	return {
		config,
		get t() {
			return snapshot.t;
		},
		get locale() {
			return snapshot.locale;
		},
		get pending() {
			return snapshot.pending;
		},
		getSnapshot: () => snapshot,
		subscribe: (listener) => {
			const entry = { call: listener };
			listeners.add(entry);
			return () => {
				listeners.delete(entry);
			};
		},
		setLocale: async (locale) => {
			const wanted = closest(locale);
			if (wanted === snapshot.pending) await download;
			else if (!isReady(wanted)) await start(wanted);
			else if (wanted !== snapshot.locale || snapshot.pending) show(wanted);
		},
	};
}
