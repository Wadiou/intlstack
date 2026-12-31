import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { LoadedMessages } from "../translator/translator.types.ts";
import { type StoredCatalog, storeOf } from "./catalog-store.ts";
import type { Messages } from "./catalogs.types.ts";
import type { MessageStore } from "./message-store.ts";

/** Each child contributes its own locale trees under the name chosen by the parent. */
type Bundle<Locale extends string> = StoredCatalog<Locale> & {
	readonly forLocale: (
		locale: Locale,
	) =>
		| { readonly messages: LoadedMessages<Locale> }
		| Promise<{ readonly messages: LoadedMessages<Locale> }>;
};

/** Catalogs by namespace. */
export type Bundles<Locale extends string> = Readonly<
	Record<string, Bundle<Locale>>
>;

/** Read the original message literals from either kind of catalog. */
type ContentOf<Part extends Bundle<never>> = Awaited<
	ReturnType<Part["forLocale"]>
>["messages"];

/** Only include languages actually supplied by at least one child. */
type ProvidedLocales<Parts extends Bundles<never>> = {
	[Name in keyof Parts]: keyof ContentOf<Parts[Name]>;
}[keyof Parts];

/** A provided group is present in the tree even when its locale is optional in a snapshot. */
type GroupAt<Content, Locale extends string> = Locale extends keyof Content
	? NonNullable<Content[Locale]>
	: never;

/** Omit absent groups so the parent can fall back independently for each key. */
export type BundleTree<Parts extends Bundles<never>, Locale extends string> = {
	readonly [
		Name in keyof Parts as Locale extends keyof ContentOf<Parts[Name]>
			? Name
			: never
	]: GroupAt<ContentOf<Parts[Name]>, Locale>;
};

/** Lazy catalogs keep their promise return type even after all downloads finish. */
type LazyResults<Parts extends Bundles<never>> = Extract<
	ReturnType<Parts[keyof Parts]["forLocale"]>,
	Promise<unknown>
>;

/** The module wrapper preserves a namespace literally named `default` during source inference. */
type BundleSource<Parts extends Bundles<never>, Tree> =
	LazyResults<Parts> extends never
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
export function overlaps(name: string, keys: readonly string[]): boolean {
	return keys.some(
		(key) =>
			key === name || key.startsWith(`${name}.`) || name.startsWith(`${key}.`),
	);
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
	const entries = Object.entries(bundles).map(
		([name, catalog]) => [name, storeOf(catalog)] as const,
	);
	const names = Object.keys(bundles);
	if (!base)
		for (const [index, name] of names.entries()) {
			if (overlaps(name, names.slice(0, index)))
				throw new IntlstackError("DUPLICATE_BUNDLE", { detail: name });
		}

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
