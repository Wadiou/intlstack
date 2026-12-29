import type { Behaviour, Config } from "../../config/config.types.ts";
import type { MessageGroup, Messages } from "../catalogs/catalogs.types.ts";
import type {
	RenderTag,
	RichValues,
	Values,
} from "../formatting/formatting.types.ts";
import type { ArgumentsFor } from "./arguments.types.ts";

/**
 * Gives the texts of an app in one language. `createTranslator` makes it.
 *
 * **Example** (A component that needs two texts)
 *
 * ```ts
 * function title(t: Translate<"title" | "cart.items">) {
 * 	return `${t("title")}: ${t("cart.items", { n: 3 })}`;
 * }
 * ```
 *
 * @template Key - Keys it can be asked for. Any string by default
 * @template Source - Default messages that supply the arguments for each key
 * @template Node - Rendered type for adapters that join rich parts into a node
 */
export type Translate<
	Key extends string = string,
	Source = unknown,
	Node = never,
> = {
	/** The text of a key. `values` fills in the message. */
	<K extends Key>(key: K, ...values: ArgumentsFor<Source, K, Values>): string;
	/** The unformatted ICU source, including fallback lookup. */
	readonly raw: (key: Key) => string;
	/** Checks the active locale and fallbacks. */
	readonly has: (key: string) => key is Key;
	/**
	 * The text of a key with tags, as parts: `["Read ", link, "."]`.
	 *
	 * `values` has a function for each tag, which gets what is inside it and gives what the app wants, such as
	 * an element. On a problem, there is one part: the text of `onMissing`.
	 */
	readonly rich: [Node] extends [never]
		? <T = never, K extends Key = Key>(
				key: K,
				...values: ArgumentsFor<Source, K, RichValues<T>, RenderTag<T>>
			) => readonly (string | T)[]
		: <K extends Key>(
				key: K,
				...values: ArgumentsFor<
					Source,
					K,
					Readonly<Record<string, Values[string] | ((children: Node) => Node)>>,
					(children: Node) => Node
				>
			) => Node;
};

/**
 * Writes the messages of one locale.
 *
 * **Example** (The same message, as text and with its tag)
 *
 * ```ts
 * const writer: MessageWriter = createMessageWriters("en")(undefined);
 * const loud: RenderTag<string> = (children) => children.join("").toUpperCase();
 *
 * writer.write("Hi {name}", { name: "Sam" }); // => "Hi Sam"
 * writer.writeRich("<b>Hi</b>", { b: loud }); // => ["HI"]
 * ```
 */
export type MessageWriter = {
	/** Writes a message as text. Tags stay as they are. */
	readonly write: (message: string, values: Values) => string;
	/** Writes a message as texts, and what the app makes of its tags. */
	readonly writeRich: <T>(
		message: string,
		values: RichValues<T>,
	) => readonly (string | T)[];
};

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
 * Makes messages of a locale that is not in the config a type error.
 *
 * Joined to the loaded messages, it says that any other locale must be `never`, which no messages are.
 *
 * **Example** (`de` is not in the config)
 *
 * ```ts
 * type Refused = UnknownLocales<"en" | "fr", { en: Messages; de: Messages }>;
 * // => { readonly de: never }
 * ```
 */
type UnknownLocales<Locale extends string, Loaded> = Readonly<
	Record<Exclude<keyof Loaded, Locale>, never>
>;

/**
 * What `createTranslator` needs.
 *
 * **Details**
 *
 * TypeScript finds all four parameters from the values, so an app never writes them.
 *
 * **Example** (The texts of a cart, for a reader in Tokyo)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
 * const t = createTranslator({
 * 	config,
 * 	locale: "en",
 * 	timeZone: "Asia/Tokyo",
 * 	messages: { en: { cart: { title: "Your cart" } } },
 * 	namespace: "cart",
 * });
 *
 * t("title"); // => "Your cart"
 * ```
 *
 * @template Locale - Locales of the config
 * @template Default - Default locale of the config, whose messages type the keys
 * @template Loaded - Messages by locale
 * @template Group - Group to look in, which must be one in the messages of the default locale
 */
export type TranslatorOptions<
	Locale extends string,
	Default extends Locale,
	Loaded extends LoadedMessages<Locale>,
	Group extends MessageGroup<DefaultMessages<Default, Loaded>>,
> = {
	/** The config of the app. */
	readonly config: Config<Locale, Default>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
	/** Time zone of the reader, such as `Asia/Tokyo`. The one of the config when it is unknown or wrong. */
	readonly timeZone?: string | undefined;
	/** The messages of that locale, and of those it falls back to. */
	readonly messages: Loaded & UnknownLocales<Locale, Loaded>;
	/** A group to look in, such as `cart`, so its keys can be written without it. */
	readonly namespace?: Group;
};

/**
 * What a translator needs, for code that types its keys by itself.
 *
 * **Example** (An app in English)
 *
 * ```ts
 * const options: UntypedOptions<"en"> = {
 * 	config: defineConfig({ locales: ["en"], defaultLocale: "en" }),
 * 	locale: "en",
 * 	messages: { en: { title: "Shop" } },
 * };
 * ```
 */
export type UntypedOptions<Locale extends string> = {
	/** The config of the app. */
	readonly config: Config<Locale>;
	/** Locale of the reader. */
	readonly locale: string;
	/** Time zone of the reader. */
	readonly timeZone?: string | undefined;
	/** The messages there are, by locale. */
	readonly messages: LoadedMessages<Locale>;
	/** A group to look in. */
	readonly namespace?: string | undefined;
	/** Called on a problem, in place of the one of the config. */
	readonly onError?: Behaviour["onError"] | undefined;
};
