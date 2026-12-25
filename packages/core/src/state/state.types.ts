import type { Config } from "../config/config.types.ts";
import type {
	MessageKey,
	Messages,
} from "../messages/catalogs/catalogs.types.ts";
import type {
	DefaultMessages,
	Translate,
} from "../messages/translator/translator.types.ts";

/**
 * The messages of a language, or a function that downloads them.
 *
 * **Details**
 *
 * A file that has the messages as its default export works too, which is what `import()` gives for JSON.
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
 * The messages of an app, by language. A language that is left out falls back to another.
 *
 * @template Locale - Languages of the app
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
	? File extends { readonly default: infer Content }
		? Content
		: File
	: Source;

/** The keys of an app, from the messages of its default language. */
export type KeyFrom<Default extends string, Sources> = MessageKey<
	MessagesFrom<DefaultMessages<Default, Sources>>
>;

/** Refuses messages of a language that is not in the config. */
type OnlyLocales<Locale extends string, Sources> = Readonly<
	Record<Exclude<keyof Sources, Locale>, never>
>;

/**
 * What `createI18n` needs.
 *
 * @template Locale - Languages of the config
 * @template Default - Default language of the config, whose messages type the keys
 * @template Sources - Messages, or how to download them, by language
 */
export type I18nOptions<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
> = {
	/** The config of the app. */
	readonly config: Config<Locale, Default>;
	/** The messages of each language, or a function that downloads them. */
	readonly messages: Sources & OnlyLocales<Locale, Sources>;
	/** Language to start in. It can be any string, such as one from a request. The default one when it is left out. */
	readonly locale?: string | undefined;
};

/**
 * The language of an app at one moment, for adapters. It never changes: a change makes a new one.
 *
 * @template Locale - Languages of the app
 * @template Key - Keys of its messages
 */
export type Snapshot<
	Locale extends string = string,
	Key extends string = string,
> = {
	/** The current language. */
	readonly locale: Locale;
	/** The language that is being downloaded, or undefined. */
	readonly pending: Locale | undefined;
	/** Gives the texts in the current language. */
	readonly t: Translate<Key>;
};

/**
 * The language of an app, its texts, and how to change it. `createI18n` makes it.
 *
 * **Details**
 *
 * An app needs `t`, `locale`, `pending` and `setLocale`. The other two are for adapters, which connect a framework to
 * it: they have the shape that `useSyncExternalStore` of React expects.
 *
 * @template Locale - Languages of the app
 * @template Key - Keys of its messages
 */
export type I18n<
	Locale extends string = string,
	Key extends string = string,
> = {
	/**
	 * Gives the texts in the current language.
	 *
	 * Call it as `i18n.t(...)`. A `t` that was taken out of `i18n` keeps the language of that moment.
	 */
	readonly t: Translate<Key>;
	/** The current language. */
	readonly locale: Locale;
	/** The language that is being downloaded, or undefined. */
	readonly pending: Locale | undefined;
	/**
	 * Changes the language, and downloads it first when needed. The last call wins.
	 *
	 * The promise ends when the download does. It never fails: a problem goes to `onError`, and the language stays.
	 */
	readonly setLocale: (locale: Locale) => Promise<void>;
	/** For adapters: calls a listener after each change. Gives the function that stops it. */
	readonly subscribe: (listener: () => void) => () => void;
	/** For adapters: the language now, as the same object until something changes. */
	readonly getSnapshot: () => Snapshot<Locale, Key>;
};
