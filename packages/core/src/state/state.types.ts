import type { Config } from "../config/config.types.ts";
import type { Formats } from "../formats/styles.types.ts";
import type { Bundles, BundleTree } from "../messages/catalogs/bundles.ts";
import type { Catalog } from "../messages/catalogs/catalog.types.ts";
import type {
	MessageGroup,
	MessageKey,
	Messages,
	MessagesIn,
} from "../messages/catalogs/messages.types.ts";
import type {
	MessageSources,
	OnlyLocales,
} from "../messages/catalogs/sources.types.ts";
import type { Translate } from "../messages/translator/translator.types.ts";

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
> = (
	| {
			readonly catalog: Catalog<Locale, Default, Sources, AppFormats>;
			readonly config?: never;
			readonly messages?: never;
	  }
	| {
			readonly catalog?: never;
			readonly config: Config<Locale, Default, AppFormats>;
			readonly messages: Sources & OnlyLocales<Locale, Sources>;
	  }
) & {
	/** Language to start in. It can be any string, such as one from a request. The default one when it is left out. */
	readonly locale?: string | undefined;
	/** Time zone of the reader, such as `Africa/Algiers`. The one of the config when it is left out. */
	readonly timeZone?: string | undefined;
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
 * @template Source - Default messages used to infer values
 */
export type Snapshot<
	Locale extends string = string,
	Key extends string = string,
	Source = unknown,
> = {
	/** The current locale. */
	readonly locale: Locale;
	/** Raw messages from the active locale, filled from its fallback chain. */
	readonly messages: Messages;
	/** The locale being loaded. */
	readonly pending: Locale | undefined;
	/** The time zone of the reader, or the one of the config. */
	readonly timeZone: string | undefined;
	/** Gives the texts in the current locale. */
	readonly t: Translate<Key, Source>;
};

/** The same instance after the requested namespaces have loaded successfully. */
export type WithBundles<
	Locale extends string,
	Source,
	AppFormats extends Formats,
	Default extends Locale,
	Parts extends Bundles<Locale>,
> = I18n<Locale, Source & BundleTree<Parts, Default>, AppFormats, Default>;

/**
 * The locale of an app, its texts, and how to change it. `createI18n` makes it.
 *
 * **Details**
 *
 * Adapters use `getSnapshot` and `subscribe` to follow changes through React’s `useSyncExternalStore`.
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
 * @template Default - Locale used to type newly added namespaces
 */
export type I18n<
	Locale extends string = string,
	Source = Messages,
	AppFormats extends Formats = Formats,
	Default extends Locale = Locale,
> = {
	/** The config of the app. */
	readonly config: Config<Locale, Default, AppFormats>;
	/**
	 * Load all requested namespaces before making any visible. The promise resolves to this same instance with the new keys typed.
	 * Adding the same catalog twice is safe. A name conflict rejects with `DUPLICATE_BUNDLE` and a failed
	 * download rejects with `LOAD_FAILED`. Both leave the previously registered namespaces intact.
	 */
	readonly addBundles: <const Parts extends Bundles<Locale>>(
		bundles: Parts,
	) => Promise<WithBundles<Locale, Source, AppFormats, Default, Parts>>;
	/**
	 * Gives the texts in the current locale.
	 *
	 * Call it as `i18n.t(...)`. A `t` that was taken out of `i18n` keeps the locale of that moment.
	 */
	readonly t: Translate<MessageKey<Source>, Source>;
	/** The current locale. */
	readonly locale: Locale;
	/** The locale that is being downloaded, or undefined. */
	readonly pending: Locale | undefined;
	/**
	 * Changes the locale, and downloads it first when needed. The last call wins.
	 *
	 * Repeated requests for the pending language wait for the same download. A superseded request can
	 * finish without changing the active language. A failed switch clears pending before calling
	 * `onError` and keeps the active translations. If the hook throws, the promise rejects.
	 */
	readonly setLocale: (locale: Locale) => Promise<void>;
	/** The time zone of the reader, or the one of the config. Without both, dates use the one of the machine. */
	readonly timeZone: string | undefined;
	/** Changes the time zone. A wrong name goes to `onError`, and the one of the config is used. */
	readonly setTimeZone: (timeZone: string | undefined) => void;
	/** For adapters: calls a listener after each change. Gives the function that stops it. */
	readonly subscribe: (listener: () => void) => () => void;
	/** For adapters: the locale now, as the same object until something changes. */
	readonly getSnapshot: () => Snapshot<Locale, MessageKey<Source>, Source>;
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
type AppMessages =
	RegisteredI18n extends I18n<
		infer _Locale,
		infer Source,
		infer _Formats,
		infer Default
	>
		? Register extends { readonly bundles: infer Parts extends Bundles<never> }
			? Source & BundleTree<Parts, Default>
			: Source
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
export type RegisteredGroup = MessageGroup<AppMessages>;

/** Messages inside the registered app's selected namespace. */
export type RegisteredMessages<Group extends string = never> = MessagesIn<
	AppMessages,
	Group
>;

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
	RegisteredMessages<Group>
>;
