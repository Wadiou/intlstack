import type { Config } from "../config/config.types.ts";
import type { Formats } from "../formats/styles.types.ts";
import type {
	MessageGroup,
	MessageKey,
	Messages,
	MessagesIn,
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

/** The messages of the default language, which type the keys of an app. */
export type SourceFrom<Default extends string, Sources> = MessagesFrom<
	DefaultMessages<Default, Sources>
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
 * @template AppFormats - Styles of the config
 */
export type I18nOptions<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
> = {
	/** The config of the app. */
	readonly config: Config<Locale, Default, AppFormats>;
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
 * @template Source - Messages of its default language, which type the keys
 * @template AppFormats - Styles of the app, with their names
 */
export type I18n<
	Locale extends string = string,
	Source = Messages,
	AppFormats extends Formats = Formats,
> = {
	/** The config of the app. */
	readonly config: Config<Locale, Locale, AppFormats>;
	/**
	 * Gives the texts in the current language.
	 *
	 * Call it as `i18n.t(...)`. A `t` that was taken out of `i18n` keeps the language of that moment.
	 */
	readonly t: Translate<MessageKey<Source>>;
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
	readonly getSnapshot: () => Snapshot<Locale, MessageKey<Source>>;
};

/**
 * What an app tells TypeScript about itself, so the hooks know its keys, languages and styles.
 *
 * **Example** (Once, in the file that makes the state)
 *
 * ```ts
 * export const i18n = createI18n({ config, messages: { en } });
 *
 * declare module "@intlstack/react" {
 * 	interface Register {
 * 		i18n: typeof i18n;
 * 	}
 * }
 * ```
 */
// oxlint-disable-next-line typescript/consistent-type-definitions, typescript/no-empty-object-type, typescript/no-empty-interface -- only an interface can be added to by an app
export interface Register {}

/** The state an app registered, or one with any keys and languages. For adapters. */
export type RegisteredI18n = Register extends {
	readonly i18n: infer Registered;
}
	? Registered
	: I18n;

/** The languages of the registered app. For adapters. */
export type RegisteredLocale =
	RegisteredI18n extends I18n<infer Locale, infer _Source, infer _Formats>
		? Locale
		: never;

/** The messages of the registered app. */
type RegisteredMessages =
	RegisteredI18n extends I18n<infer _Locale, infer Source, infer _Formats>
		? Source
		: never;

/** The styles of the registered app. For adapters. */
export type RegisteredFormats =
	RegisteredI18n extends I18n<infer _Locale, infer _Source, infer AppFormats>
		? AppFormats
		: never;

/** The groups of the registered app, for `namespace`. For adapters. */
export type RegisteredGroup = MessageGroup<RegisteredMessages>;

/**
 * The keys of the registered app, inside a group. For adapters.
 *
 * @template Group - Name of the group, or `never` for none
 */
export type RegisteredKey<Group extends string = never> = MessageKey<
	MessagesIn<RegisteredMessages, Group>
>;
