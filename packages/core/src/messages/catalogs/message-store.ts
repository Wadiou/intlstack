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
	// Such as "<html>…", or null.
	if (typeof file !== "object" || file === null) {
		throw new IntlstackError("NOT_MESSAGES");
	}

	// `import("./fr.json")` gives { default: { title: "Boutique" } }, and `fetch` gives { title: "Boutique" }.
	return typeof file.default === "object" ? file.default : file;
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

	// A missing locale holds its loader or the promise all current readers are waiting for.
	const missing = new Map<Locale, (() => Promise<Messages>) | Promise<void>>();

	// Puts each source in one of the two. A locale without a source is in neither: it uses its fallback.
	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (typeof source === "function") missing.set(locale, source);
		else if (source) given[locale] = source;
	}

	// Starts with the included messages, and grows with each download.
	let loaded: LoadedMessages<Locale> = given;

	// A new object lets existing translators keep the messages they started with.
	const download = async (locale: Locale, source: () => Promise<Messages>) => {
		const messages = readFile(await source());
		loaded = { ...loaded, [locale]: messages };
		missing.delete(locale);
	};

	const load = (locale: Locale) => {
		const source = missing.get(locale);
		// Undefined for an available locale, or the in-flight promise for a shared download.
		if (typeof source !== "function") return source;

		// Restore the loader after the promise is stored, even if the source throws synchronously.
		// oxlint-disable-next-line promise/prefer-await-to-callbacks -- store the shared promise before a synchronous failure restores the loader
		const started = download(locale, source).catch((error: unknown) => {
			missing.set(locale, source);
			throw new IntlstackError("LOAD_FAILED", { detail: locale, cause: error });
		});
		missing.set(locale, started);
		return started;
	};

	return {
		loaded: () => loaded,

		has: (wanted) => !wanted.some((locale) => missing.has(locale)),

		// All at the same time: ["fr-CA", "fr", "en"]
		load: async (wanted) => {
			await Promise.all(wanted.map(load));
		},
	};
}
