import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { type StoredCatalog, storeOf } from "./catalog-store.ts";
import type { Catalog } from "./catalog.types.ts";
import type { MessageStore } from "./message-store.ts";
import type { Messages } from "./messages.types.ts";
import type { LoadedMessages, MessagesFrom } from "./sources.types.ts";

/** Only catalogs can contribute a namespace. Their stored sources determine the keys. */
export type Bundles<Locale extends string> = Readonly<
	Record<string, StoredCatalog<Locale>>
>;

/** Read source declarations independently of the fixed reader's hydration payload. */
type SourcesOf<Part> =
	Part extends Catalog<
		infer _Locale,
		infer _Default,
		infer Sources,
		infer _Formats
	>
		? Sources
		: never;

/** Only include languages actually supplied by at least one child. */
type ProvidedLocales<Parts extends Bundles<never>> = {
	[Name in keyof Parts]: keyof SourcesOf<Parts[Name]>;
}[keyof Parts];

/** A provided group is present in the tree even when its locale is optional in a snapshot. */
type GroupAt<Content, Locale extends string> = Locale extends keyof Content
	? MessagesFrom<NonNullable<Content[Locale]>>
	: never;

/** Omit absent groups so the parent can fall back independently for each key. */
export type BundleTree<Parts extends Bundles<never>, Locale extends string> = {
	readonly [
		Name in keyof Parts as Locale extends keyof SourcesOf<Parts[Name]>
			? Name
			: never
	]: GroupAt<SourcesOf<Parts[Name]>, Locale>;
};

/** The module wrapper preserves a namespace literally named `default` during source inference. */
type BundleSource<Parts extends Bundles<never>, Tree> =
	SourcesOf<Parts[keyof Parts]> extends LoadedMessages<string>
		? Tree
		: () => Promise<{ readonly default: Tree }>;

/** Catalog sources indexed by the locales shared with the parent config. */
export type BundleSources<
	Locale extends string,
	Parts extends Bundles<never>,
> = {
	readonly [L in Locale & ProvidedLocales<Parts>]: BundleSource<
		Parts,
		BundleTree<Parts, L>
	>;
};

/**
 * A dotted key and a nested group share the same lookup path.
 * @param name - Proposed namespace
 * @param keys - Names already in use
 * @returns Whether one path contains the other
 */
function overlaps(name: string, keys: readonly string[]): boolean {
	return keys.some(
		(key) =>
			key === name || key.startsWith(`${name}.`) || name.startsWith(`${key}.`),
	);
}

/**
 * Check a new namespace against the names already reserved in this batch.
 * @param name - Proposed namespace
 * @param names - Previously accepted names
 * @throws `DUPLICATE_BUNDLE` for equal or overlapping paths
 */
export function assertBundleName(name: string, names: readonly string[]): void {
	if (overlaps(name, names))
		throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
}

/**
 * Only inspect available roots. Lazy languages are checked again on activation.
 * @param base - Original catalog
 * @param names - Names reserved by the application
 * @param locales - Languages to inspect
 * @returns The first conflicting namespace error, if any
 */
export function bundleConflict<Locale extends string>(
	base: MessageStore<Locale>,
	names: readonly string[],
	locales: readonly Locale[],
) {
	if (!names.length) return;
	for (const locale of locales) {
		const keys = base.names ?? Object.keys(base.get(locale) ?? {});
		const detail = names.find((name) => overlaps(name, keys));
		if (detail !== undefined)
			return new IntlstackError("DUPLICATE_BUNDLE", { detail });
	}
}

/**
 * Combine stores without calling child translators or flattening fallback languages.
 *
 * @param bundles - The child catalogs, keyed by namespace
 * @param base - Existing messages of an instance when adding namespaces
 * @returns A snapshot of the named groups whenever a translator is created
 */
export function bundleStore<Locale extends string>(
	bundles: Bundles<Locale>,
	base?: MessageStore<Locale>,
): MessageStore<Locale> {
	const names: string[] = [];
	const entries = Object.entries(bundles).map(([name, catalog]) => {
		// Live registration already checked the full batch before loading.
		if (!base) assertBundleName(name, names);
		names.push(name);
		return [name, storeOf(catalog)] as const;
	});
	const stores = entries.map(([, store]) => store);

	if (base) stores.push(base);
	return {
		names,
		invalidate: (locale) => {
			for (const store of stores) store.invalidate(locale);
		},
		revision: (wanted) =>
			stores.reduce((sum, store) => sum + store.revision(wanted), 0),
		included: stores.every((store) => store.included),
		has: (wanted) => stores.every((store) => store.has(wanted)),
		load: (wanted) => Promise.all(stores.map((store) => store.load(wanted))),
		get: (locale) => {
			const groups: [string, Messages][] = [];
			for (const [name, store] of entries) {
				const messages = store.get(locale);
				if (messages) groups.push([name, messages]);
			}

			const original = base?.get(locale);
			if (!groups.length) return original;
			const named = Object.fromEntries(groups);
			return original ? { ...named, ...original } : named;
		},
	};
}
