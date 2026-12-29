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
 * 	return store.get("fr");
 * }
 * ```
 */
export type MessageStore<Locale extends string> = {
	/** Whether every source was included at creation, before any downloads. */
	readonly included: boolean;
	/** Messages already loaded for one locale, before falling back. */
	readonly get: (locale: Locale) => Messages | undefined;
	/** True when none of these locales has to be downloaded. */
	readonly has: (locales: readonly Locale[]) => boolean;
	/** Downloads those of these locales that are missing. Rejects when one fails, and keeps the others. */
	readonly load: (locales: readonly Locale[]) => Promise<unknown>;
};

/**
 * Take a snapshot of a fallback chain, so later downloads cannot change an existing translator.
 *
 * @param store - Shared messages
 * @param chain - The requested locale followed by its fallbacks
 * @returns Only the messages currently available in this chain
 */
export function snapshot<Locale extends string>(
	store: MessageStore<Locale>,
	chain: readonly Locale[],
): LoadedMessages<Locale> {
	const loaded: Partial<Record<Locale, Messages>> = {};
	for (const key of chain) {
		const messages = store.get(key);
		if (messages) loaded[key] = messages;
	}

	return loaded;
}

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
 * store.get("fr"); // => { title: "Boutique" }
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
	const loaded: Partial<Record<Locale, Messages>> = {};

	// The locales still to download, with their function: "fr" => () => import("./fr.json")
	const missing = new Map<Locale, () => Promise<void>>();

	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (!source) continue;
		if (typeof source !== "function") {
			loaded[locale] = source;
			continue;
		}

		// Share this download until it succeeds or the next call retries it.
		let pending: Promise<void> | undefined;
		const download = async () => {
			loaded[locale] = readFile(await source());
			missing.delete(locale);
		};

		// Reset after the assignment even when the source throws synchronously.
		const retryOnFailure = (error: unknown): never => {
			pending = undefined;
			throw new IntlstackError("LOAD_FAILED", { detail: locale, cause: error });
		};

		missing.set(locale, () => {
			pending ??= download().catch(retryOnFailure);
			return pending;
		});
	}

	return {
		included: missing.size === 0,
		get: (locale) => loaded[locale],

		has: (wanted) => !wanted.some((locale) => missing.has(locale)),

		// All at the same time: ["fr-CA", "fr", "en"]
		load: (wanted) =>
			Promise.all(wanted.map((locale) => missing.get(locale)?.())),
	};
}
