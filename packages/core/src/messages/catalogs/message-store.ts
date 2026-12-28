import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { LoadedMessages } from "../translator/translator.types.ts";
import type { Messages } from "./catalogs.types.ts";
import type { MessageSource, MessageSources } from "./sources.types.ts";

/** Internal access for state instances that share a catalog. */
export const catalogStore = Symbol("catalog");

/**
 * Keeps the messages of each locale, and downloads those that are missing.
 *
 * **Example** (Waiting for `fr`)
 *
 * ```ts
 * async function french(store: MessageStore<"en" | "fr">) {
 * 	await store.load(["fr"]);
 * 	return store.loaded().fr;
 * }
 * ```
 */
export type MessageStore<Locale extends string> = {
	/** The messages loaded so far, by locale: `{ en: { title: "Shop" } }` */
	readonly loaded: () => LoadedMessages<Locale>;
	/** True when none of these locales has to be downloaded. */
	readonly has: (locales: readonly Locale[]) => boolean;
	/** Downloads those of these locales that are missing. Rejects when one fails, and keeps the others. */
	readonly load: (locales: readonly Locale[]) => Promise<void>;
};

/**
 * Takes the messages out of a downloaded file.
 *
 * **Example** (A JSON file, from `import()` and from `fetch`)
 *
 * ```ts
 * readFile({ default: { title: "Boutique" } }); // => { title: "Boutique" }
 * readFile({ title: "Boutique" }); // => { title: "Boutique" }
 * ```
 *
 * @internal
 * @param file - The messages, or a module with them as its default export
 * @returns The messages
 * @throws `NOT_MESSAGES` when it is not an object, such as the HTML of a 404 page
 */
function readFile(file: Messages): Messages {
	// Only a lone default group is a module wrapper. Its siblings belong to a raw catalog.
	const content =
		typeof file?.default === "object" && Object.keys(file).length === 1
			? file.default
			: file;
	if (!content || typeof content !== "object" || Array.isArray(content)) {
		throw new IntlstackError("NOT_MESSAGES");
	}

	return content;
}

/**
 * Creates a {@link MessageStore}.
 *
 * **Details**
 *
 * A locale is downloaded once, even when it is requested twice at the same time. After a failed download, the next
 * call tries again.
 *
 * **Example** (`en` is included, `fr` is downloaded)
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
 * @param locales - The locales of the app
 * @param sources - The messages of each locale, or a function that downloads them
 * @returns The store
 */
export function createMessageStore<Locale extends string>(
	locales: readonly Locale[],
	sources: MessageSources<Locale>,
): MessageStore<Locale> {
	// The messages included in the app: { en: { title: "Shop" } }
	const given: Partial<Record<Locale, Messages>> = {};

	// The locales still to download, with their function: "fr" => () => import("./fr.json")
	const missing = new Map<Locale, () => Promise<Messages>>();

	// Puts each source in one of the two. A locale without a source is in neither: it uses its fallback.
	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (typeof source === "function") missing.set(locale, source);
		else if (source) given[locale] = source;
	}

	// Starts with the included messages, and grows with each download.
	let loaded: LoadedMessages<Locale> = given;

	// The downloads that have not ended yet: "fr" => its promise
	const downloads = new Map<Locale, Promise<void>>();

	// Downloads one locale, and keeps its messages.
	const download = async (
		locale: Locale,
		source: () => Promise<Messages>,
	): Promise<void> => {
		try {
			const messages = readFile(await source());

			// A new object, so a `t` created before keeps the messages it had.
			loaded = { ...loaded, [locale]: messages };

			// `has(["fr"])` is true from now on.
			missing.delete(locale);
		} catch (error) {
			// "fr" stays in `missing`, so the next call tries again.
			throw new IntlstackError("LOAD_FAILED", { detail: locale, cause: error });
		}
	};

	// Loads one locale, if needed.
	const load = async (locale: Locale): Promise<void> => {
		// Undefined when it is already loaded.
		const source = missing.get(locale);
		if (!source) return;

		// Already being downloaded: waits for the same one.
		const running = downloads.get(locale);
		if (running) return running;

		// Forgotten when it ends, so a failed one can be tried again. `finally` always runs after the `set` below, even when
		// `source` throws at once.
		const started = download(locale, source).finally(() => {
			downloads.delete(locale);
		});
		downloads.set(locale, started);

		return started;
	};

	return {
		loaded: () => loaded,

		has: (wanted) => !wanted.some((locale) => missing.has(locale)),

		// All at the same time: ["fr-CA", "fr", "en"]
		load: async (wanted) => {
			await Promise.all(wanted.map((locale) => load(locale)));
		},
	};
}
