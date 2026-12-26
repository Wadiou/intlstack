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
 * The messages of a locale, or a function that downloads them.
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
	? File extends { readonly default: infer Content }
		? Content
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
type OnlyLocales<Locale extends string, Sources> = Readonly<
	Record<Exclude<keyof Sources, Locale>, never>
>;

/**
 * What `createI18n` needs.
 *
 * **Example** (Starting in the locale of a request)
 *
 * ```ts
 * const i18n = createI18n({
 * 	config: defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
 * 	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
 * 	locale: "fr",
 * });
 *
 * i18n.locale; // => "fr"
 * ```
 *
 * @template Locale - Locales of the config
 * @template Default - Default locale of the config, whose messages type the keys
 * @template Sources - Messages, or how to download them, by locale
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
	/** The messages of each locale, or a function that downloads them. */
	readonly messages: Sources & OnlyLocales<Locale, Sources>;
	/** Language to start in. It can be any string, such as one from a request. The default one when it is left out. */
	readonly locale?: string | undefined;
};

/**
 * The locale of an app at one moment, for adapters. It never changes: a change makes a new one.
 *
 * **Example** (What an adapter shows while a locale is on its way)
 *
 * ```ts
 * function status({ locale, pending }: Snapshot): string {
 * 	return pending === undefined ? locale : `${locale}, soon ${pending}`;
 * }
 * ```
 *
 * @template Locale - Locales of the app
 * @template Key - Keys of its messages
 */
export type Snapshot<
	Locale extends string = string,
	Key extends string = string,
> = {
	/** The current locale. */
	readonly locale: Locale;
	/** The locale that is being downloaded, or undefined. */
	readonly pending: Locale | undefined;
	/** Gives the texts in the current locale. */
	readonly t: Translate<Key>;
};

/**
 * The locale of an app, its texts, and how to change it. `createI18n` makes it.
 *
 * **Details**
 *
 * An app needs `t`, `locale`, `pending` and `setLocale`. The other two are for adapters, which connect a framework to
 * it: they have the shape that `useSyncExternalStore` of React expects.
 *
 * **Example** (Changing the locale, and an adapter that listens)
 *
 * ```ts
 * const i18n: I18n<"en" | "fr"> = createI18n({
 * 	config: defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
 * 	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
 * });
 * const stop = i18n.subscribe(() => console.log(i18n.locale));
 *
 * i18n.t("title"); // => "Shop"
 * await i18n.setLocale("fr"); // prints "fr"
 * i18n.t("title"); // => "Boutique"
 * stop();
 * ```
 *
 * @template Locale - Locales of the app
 * @template Source - Messages of its default locale, which type the keys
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
	 * Gives the texts in the current locale.
	 *
	 * Call it as `i18n.t(...)`. A `t` that was taken out of `i18n` keeps the locale of that moment.
	 */
	readonly t: Translate<MessageKey<Source>>;
	/** The current locale. */
	readonly locale: Locale;
	/** The locale that is being downloaded, or undefined. */
	readonly pending: Locale | undefined;
	/**
	 * Changes the locale, and downloads it first when needed. The last call wins.
	 *
	 * The promise ends when the download does. It never fails: a problem goes to `onError`, and the locale stays.
	 */
	readonly setLocale: (locale: Locale) => Promise<void>;
	/** For adapters: calls a listener after each change. Gives the function that stops it. */
	readonly subscribe: (listener: () => void) => () => void;
	/** For adapters: the locale now, as the same object until something changes. */
	readonly getSnapshot: () => Snapshot<Locale, MessageKey<Source>>;
};

/**
 * What an app tells TypeScript about itself, so the hooks know its keys, locales and styles.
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

/**
 * The state an app registered, or one with any keys and locales. For adapters.
 *
 * **Example** (A hook that gives the state of any app)
 *
 * ```ts
 * function locales(i18n: RegisteredI18n): readonly string[] {
 * 	return i18n.config.locales;
 * }
 * ```
 */
export type RegisteredI18n = Register extends {
	readonly i18n: infer Registered;
}
	? Registered
	: I18n;

/**
 * The locales of the registered app. For adapters.
 *
 * **Example** (An app in English and French)
 *
 * ```ts
 * type Locale = RegisteredLocale; // "en" | "fr"
 * ```
 */
export type RegisteredLocale =
	RegisteredI18n extends I18n<infer Locale, infer _Source, infer _Formats>
		? Locale
		: never;

/** The messages of the registered app. */
type RegisteredMessages =
	RegisteredI18n extends I18n<infer _Locale, infer Source, infer _Formats>
		? Source
		: never;

/**
 * The styles of the registered app. For adapters.
 *
 * **Example** (A formatter that knows the styles of the app)
 *
 * ```ts
 * type AppFormatter = Formatter<RegisteredFormats>;
 * ```
 */
export type RegisteredFormats =
	RegisteredI18n extends I18n<infer _Locale, infer _Source, infer AppFormats>
		? AppFormats
		: never;

/**
 * The groups of the registered app, for `namespace`. For adapters.
 *
 * **Example** (An app with the messages `{ title, cart: { items } }`)
 *
 * ```ts
 * type Group = RegisteredGroup; // "cart"
 * ```
 */
export type RegisteredGroup = MessageGroup<RegisteredMessages>;

/**
 * The keys of the registered app, inside a group. For adapters.
 *
 * **Example** (An app with the messages `{ title, cart: { items } }`)
 *
 * ```ts
 * type Key = RegisteredKey; // "title" | "cart.items"
 * ```
 *
 * @template Group - Name of the group, or `never` for none
 */
export type RegisteredKey<Group extends string = never> = MessageKey<
	MessagesIn<RegisteredMessages, Group>
>;
