import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { Messages } from "./messages.types.ts";
import type {
	LoadedMessages,
	MessageSource,
	MessageSources,
} from "./sources.types.ts";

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
 * Take a snapshot of a fallback chain, so later downloads cannot change an existing translator.
 *
 * @param store - Shared messages
 * @param chain - The requested locale followed by its fallbacks
 * @returns Only the messages currently available in this chain
 */
export function captureMessages<Locale extends string>(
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
 * Read JSON from a fetch or dynamic import. A synchronous throw also becomes a rejected promise.
 * @param source - Lazy catalog loader
 * @returns The message tree inside the file
 * @throws `NOT_MESSAGES` for invalid content
 */
async function downloadMessages(
	source: LazySource["source"],
): Promise<Messages> {
	const file = await source();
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

/** One generation of a lazy locale. Invalidation replaces the entry, keeping the last good messages. */
type LazySource = {
	readonly source: () => Promise<Messages>;
	revision: number;
	ready: boolean;
	pending?: Promise<void> | undefined;
};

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
	const loaded: Partial<Record<Locale, Messages>> = {};
	const lazy = new Map<Locale, LazySource>();
	for (const locale of locales) {
		const source: MessageSource | undefined = sources[locale];
		if (typeof source === "function")
			lazy.set(locale, { source, revision: 0, ready: false });
		else if (source) loaded[locale] = source;
	}

	const load = (locale: Locale): Promise<void> | undefined => {
		const entry = lazy.get(locale);
		if (!entry || entry.ready) return;
		if (entry.pending) return entry.pending;

		// A stale reader joins the replacement. Its failure must propagate without another retry.
		const download = async (): Promise<void> => {
			let messages: Messages;
			try {
				messages = await downloadMessages(entry.source);
			} catch (error) {
				if (lazy.get(locale) !== entry) return load(locale);
				entry.pending = undefined;
				throw new IntlstackError("LOAD_FAILED", {
					detail: locale,
					cause: error,
				});
			}

			if (lazy.get(locale) !== entry) return load(locale);
			loaded[locale] = messages;
			entry.revision += 1;
			entry.ready = true;
		};

		entry.pending = download();
		return entry.pending;
	};

	return {
		revision: (chain) =>
			chain.reduce((sum, locale) => sum + (lazy.get(locale)?.revision ?? 0), 0),
		invalidate: (locale) => {
			for (const key of locale === undefined ? lazy.keys() : [locale]) {
				const entry = lazy.get(key);
				if (entry)
					lazy.set(key, { ...entry, pending: undefined, ready: false });
			}
		},
		included: lazy.size === 0,
		get: (locale) => loaded[locale],
		has: (chain) => chain.every((locale) => lazy.get(locale)?.ready !== false),
		load: (chain) => Promise.all(chain.map(load)),
	};
}
