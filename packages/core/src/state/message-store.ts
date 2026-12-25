import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { Messages } from "../messages/catalogs/catalogs.types.ts";
import type { LoadedMessages } from "../messages/translator/translator.types.ts";
import type { MessageSource, MessageSources } from "./state.types.ts";

/**
 * Keeps the messages of an app, and downloads those that are missing.
 *
 * **Example** (Waiting for French)
 *
 * ```ts
 * async function french(store: MessageStore<"en" | "fr">) {
 * 	await store.load(["fr"]);
 * 	return store.loaded().fr;
 * }
 * ```
 */
export type MessageStore<Locale extends string> = {
	/** The messages there are now, by locale. */
	readonly loaded: () => LoadedMessages<Locale>;
	/** Whether none of some locales has to be downloaded. */
	readonly has: (locales: readonly Locale[]) => boolean;
	/** Downloads what is missing of some locales. Fails when one of them does, and keeps the others. */
	readonly load: (locales: readonly Locale[]) => Promise<void>;
};

/**
 * Takes the messages out of what a download gave.
 *
 * @param file - Messages, or a file that has them as its default export
 * @returns The messages
 * @throws When it is something else. A server can answer with a page, or with nothing
 */
function readFile(file: Messages): Messages {
	if (typeof file !== "object" || file === null) {
		throw new TypeError("Not messages");
	}
	return typeof file.default === "object" ? file.default : file;
}

/**
 * Creates the store of the messages of an app.
 *
 * **Details**
 *
 * A locale is downloaded once, also when it is asked for twice at the same time. A failed download is forgotten,
 * so the next call tries again.
 *
 * **Example** (English is there, and French is downloaded)
 *
 * ```ts
 * const store = createMessageStore(["en", "fr"], {
 * 	en: { title: "Shop" },
 * 	fr: async () => ({ title: "Boutique" }),
 * });
 *
 * store.has(["fr"]); // => false
 * await store.load(["fr"]);
 * store.has(["fr"]); // => true
 * store.loaded().fr; // => { title: "Boutique" }
 * ```
 *
 * @internal
 * @param locales - Locales of the app
 * @param sources - Messages, or how to download them, by locale
 * @returns The store
 */
export function createMessageStore<Locale extends string>(
	locales: readonly Locale[],
	sources: MessageSources<Locale>,
): MessageStore<Locale> {
	const given: Partial<Record<Locale, Messages>> = {};
	const missing = new Map<Locale, () => Promise<Messages>>();
	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (typeof source === "function") missing.set(locale, source);
		else if (source) given[locale] = source;
	}
	let loaded: LoadedMessages<Locale> = given;
	const downloads = new Map<Locale, Promise<void>>();

	const download = async (
		locale: Locale,
		source: () => Promise<Messages>,
	): Promise<void> => {
		try {
			const messages = readFile(await source());
			loaded = { ...loaded, [locale]: messages };
			missing.delete(locale);
		} catch (error) {
			throw new IntlstackError("LOAD_FAILED", { detail: locale, cause: error });
		} finally {
			downloads.delete(locale);
		}
	};

	const load = async (locale: Locale): Promise<void> => {
		const source = missing.get(locale);
		if (!source) return;
		const started = downloads.get(locale) ?? download(locale, source);
		downloads.set(locale, started);
		await started;
	};

	return {
		loaded: () => loaded,
		has: (wanted) => !wanted.some((locale) => missing.has(locale)),
		load: async (wanted) => {
			await Promise.all(wanted.map((locale) => load(locale)));
		},
	};
}
