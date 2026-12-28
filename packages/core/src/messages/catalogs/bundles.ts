import type { LoadedMessages } from "../translator/translator.types.ts";
import type { LocaleTools } from "./create-catalog.ts";
import { catalogStore, type MessageStore } from "./message-store.ts";

/** Each child contributes its own locale trees under the name chosen by the parent. */
type Bundle<Locale extends string> = {
	readonly [catalogStore]: MessageStore<Locale>;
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

/** Preserve the actual message literals of every child that provides this locale. */
export type BundleTree<Parts extends Bundles<never>, Locale extends string> = {
	readonly [
		Name in keyof Parts as Locale extends keyof LocaleTools<
			Parts[Name]
		>["messages"]
			? Name
			: never
	]: Locale extends keyof LocaleTools<Parts[Name]>["messages"]
		? NonNullable<LocaleTools<Parts[Name]>["messages"][Locale]>
		: never;
};

/** A single lazy child makes the composed catalog asynchronous, even after warming it. */
export type BundleSources<
	Locale extends string,
	Parts extends Bundles<never>,
> = {
	readonly [
		L in Locale &
			{
				[Name in keyof Parts]: keyof LocaleTools<Parts[Name]>["messages"];
			}[keyof Parts]
	]: Extract<
		ReturnType<Parts[keyof Parts]["forLocale"]>,
		Promise<unknown>
	> extends never
		? BundleTree<Parts, L>
		: () => Promise<{ readonly default: BundleTree<Parts, L> }>;
};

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
	const entries = Object.entries(bundles);
	const stores = entries.map(([, catalog]) => catalog[catalogStore]);
	if (base) stores.push(base);
	return {
		included: stores.every((store) => store.included),
		has: (wanted) => stores.every((store) => store.has(wanted)),
		load: (wanted) => Promise.all(stores.map((store) => store.load(wanted))),
		get: (locale) => {
			const groups = entries.flatMap(([name, catalog]) => {
				const messages = catalog[catalogStore].get(locale);
				return messages ? [[name, messages]] : [];
			});
			const original = base?.get(locale);
			if (!groups.length) return original;
			const named = Object.fromEntries(groups);
			return original ? { ...named, ...original } : named;
		},
	};
}
