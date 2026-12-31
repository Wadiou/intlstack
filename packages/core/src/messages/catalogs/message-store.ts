import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { LoadedMessages } from "../translator/translator.types.ts";
import type { Messages } from "./catalogs.types.ts";
import type { MessageSource, MessageSources } from "./sources.types.ts";

/** Internal access for state instances that share a catalog. */
export const catalogStore = Symbol.for("intlstack.catalog.v1");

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
	/** Names reserved even before the first child downloads. */
	readonly names?: readonly string[];
	/** Mark lazy sources for the next reader to reload. */
	readonly invalidate: (locale?: Locale) => void;
	/** Whether every source was included at creation, before any downloads. */
	readonly included: boolean;
	/** A monotonic count for the selected locales, including their child bundles. */
	readonly revision: (wanted: readonly Locale[]) => number;
	/** Messages already loaded for one locale, before falling back. */
	readonly get: (locale: Locale) => Messages | undefined;
	/** True when none of these locales has to be downloaded. */
	readonly has: (locales: readonly Locale[]) => boolean;
	/** Downloads those of these locales that are missing. Rejects when one fails, and keeps the others. */
	readonly load: (locales: readonly Locale[]) => Promise<unknown>;
};

/**
 * Separate installations can share downloads when their storage contracts match.
 * @param catalog - Catalog supplied by the application
 * @param catalog.catalogStore - Internal versioned store
 * @returns Its validated message store
 */
export function storeOf<Locale extends string>(catalog: {
	readonly [catalogStore]: MessageStore<Locale>;
}): MessageStore<Locale> {
	const store = catalog[catalogStore];
	if (
		typeof store?.included !== "boolean" ||
		typeof store.get !== "function" ||
		typeof store.has !== "function" ||
		typeof store.load !== "function" ||
		typeof store.invalidate !== "function" ||
		typeof store.revision !== "function" ||
		(store.names !== undefined && !Array.isArray(store.names))
	)
		throw new IntlstackError("INVALID_VALUE", {
			detail: "incompatible catalog",
		});
	return store;
}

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
	// `import("./fr.json")` through a bundler gives { default: all, title: all.title }: each other key repeats one of
	// `default`. In a catalog that has a group named "default", the other keys are its own.
	const inner = file?.default;
	const isModule =
		typeof inner === "object" &&
		Object.keys(file).every(
			(key) =>
				key === "default" || file[key] === (inner as Messages | null)?.[key],
		);
	const content = isModule ? (inner as Messages) : file;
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

	const revisions = new Map<Locale, number>();
	const resets = new Map<Locale, () => void>();
	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (!source) continue;
		if (typeof source !== "function") {
			loaded[locale] = source;
			continue;
		}

		// Share this download until it succeeds or the next call retries it.
		let pending: Promise<void> | undefined;
		let generation = 0;
		const download = async (version: number) => {
			const value = readFile(await source());
			// An older response must never overwrite a newer download.
			if (generation !== version) {
				await missing.get(locale)?.();
				return;
			}

			loaded[locale] = value;
			revisions.set(locale, version + 1);
			missing.delete(locale);
		};

		const load = () => {
			const version = generation;
			// A synchronous throw also needs to clear pending after the assignment.
			const retryOnFailure = (cause: unknown): never => {
				if (version === generation) pending = undefined;
				throw new IntlstackError("LOAD_FAILED", { detail: locale, cause });
			};

			pending ??= download(version).catch(retryOnFailure);
			return pending;
		};

		resets.set(locale, () => {
			generation += 1;
			pending = undefined;
			missing.set(locale, load);
		});
		missing.set(locale, load);
	}

	return {
		// Only successful downloads advance the revision of the affected chain.
		revision: (wanted) =>
			wanted.reduce((total, key) => total + (revisions.get(key) ?? 0), 0),
		invalidate: (locale) => {
			if (locale === undefined) {
				for (const reset of resets.values()) reset();
			} else {
				resets.get(locale)?.();
			}
		},
		included: missing.size === 0,
		get: (locale) => loaded[locale],

		has: (wanted) => !wanted.some((locale) => missing.has(locale)),

		// All at the same time: ["fr-CA", "fr", "en"]
		load: (wanted) =>
			Promise.all(wanted.map((locale) => missing.get(locale)?.())),
	};
}
