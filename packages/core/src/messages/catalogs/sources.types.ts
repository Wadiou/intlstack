import type { Messages } from "./messages.types.ts";

/**
 * The messages an app has loaded, by locale. Not every locale has to be there.
 *
 * **Example** (French is not there yet)
 *
 * ```ts
 * const messages: LoadedMessages<"en" | "fr"> = { en: { title: "Shop" } };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type LoadedMessages<Locale extends string> = Readonly<
	Partial<Record<Locale, Messages>>
>;

/**
 * The messages of the default locale, which type the keys.
 *
 * **Details**
 *
 * It is `never` when they are not among the loaded ones. `MessageKey` then allows any string.
 *
 * **Example** (English is the default)
 *
 * ```ts
 * type Loaded = { en: { title: string }; fr: { title: string } };
 *
 * type Source = DefaultMessages<"en", Loaded>;
 * // => { title: string }
 *
 * type NotLoaded = DefaultMessages<"en", { fr: { title: string } }>;
 * // => never
 * ```
 *
 * @template Default - Default locale of the app
 * @template Loaded - Messages by locale
 */
export type DefaultMessages<
	Default extends string,
	Loaded,
> = Default extends keyof Loaded ? Loaded[Default] : never;

/**
 * The messages of a locale, or a function that downloads them.
 *
 * **Details**
 *
 * A loader returning only a `default` group is treated as a module with a default export.
 * To load a catalog whose only group is named `default`, return `{ default: catalog }`.
 *
 * **Example** (One that is there, one from a file, one from a server)
 *
 * ```ts
 * const english: MessageSource = { title: "Shop" };
 * const french: MessageSource = () => import("./fr.json");
 * const german: MessageSource = () => fetch("/messages/de").then((response) => response.json());
 * ```
 */
export type MessageSource = Messages | (() => Promise<Messages>);

/**
 * The messages of an app, by locale. A locale that is left out falls back to another.
 *
 * **Example** (English is there, and French is downloaded)
 *
 * ```ts
 * const messages: MessageSources<"en" | "fr"> = {
 * 	en: { title: "Shop" },
 * 	fr: () => import("./fr.json"),
 * };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type MessageSources<Locale extends string> = Readonly<
	Partial<Record<Locale, MessageSource>>
>;

/**
 * The messages a source gives, once they are there.
 *
 * **Example** (The same messages, three times)
 *
 * ```ts
 * type There = MessagesFrom<{ title: string }>;
 * type Downloaded = MessagesFrom<() => Promise<{ title: string }>>;
 * type File = MessagesFrom<() => Promise<{ default: { title: string } }>>;
 * // => { title: string }
 * ```
 *
 * @template Source - Messages, or a function that downloads them
 */
export type MessagesFrom<Source> = Source extends () => Promise<infer File>
	? File extends { readonly default: infer Content extends Messages }
		? keyof File extends "default"
			? Content
			: File
		: File
	: Source;

/**
 * The messages of the default locale, which type the keys of an app.
 *
 * **Example** (English is the default locale, and is downloaded)
 *
 * ```ts
 * type Source = SourceFrom<
 * 	"en",
 * 	{ en: () => Promise<{ default: { title: string } }> }
 * >;
 * // => { title: string }
 * ```
 */
export type SourceFrom<Default extends string, Sources> = MessagesFrom<
	DefaultMessages<Default, Sources>
>;

/**
 * Makes messages of a locale that is not in the config a type error.
 *
 * **Example** (`de` is not in the config)
 *
 * ```ts
 * type Refused = OnlyLocales<"en" | "fr", { en: Messages; de: Messages }>;
 * // => { readonly de: never }
 * ```
 */
export type OnlyLocales<Locale extends string, Sources> = Readonly<
	Record<Exclude<keyof Sources, Locale>, never>
>;
