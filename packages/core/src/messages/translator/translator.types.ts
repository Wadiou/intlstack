import type { Config } from "../../config/config.types.ts";
import type { MessageGroup, Messages } from "../catalogs/catalogs.types.ts";
import type { RichValues, Values } from "../formatting/formatting.types.ts";

/** Gives the texts of an app in one language. */
export type Translate<Key extends string = string> = {
	/** The text of a key. `values` fills in the message. */
	(key: Key, values?: Values): string;
	/** Whether a key has a text, in this language or one it falls back to. */
	readonly has: (key: string) => key is Key;
	/**
	 * The text of a key with tags, as parts: `["Read ", link, "."]`.
	 *
	 * `values` has a function for each tag, which gets what is inside it and gives what the app wants, such as
	 * an element. On a problem, there is one part: the text of `onMissing`.
	 */
	readonly rich: <T = never>(
		key: Key,
		values?: RichValues<T>,
	) => readonly (string | T)[];
};

/** Writes the messages of one locale. */
export type MessageWriter = {
	/** Writes a message as text. Tags stay as they are. */
	readonly write: (message: string, values: Values) => string;
	/** Writes a message as texts, and what the app makes of its tags. */
	readonly writeRich: <T>(
		message: string,
		values: RichValues<T>,
	) => readonly (string | T)[];
};

/** The messages an app has loaded, by locale. */
export type LoadedMessages<L extends string> = Readonly<
	Partial<Record<L, Messages>>
>;

/** The messages of the default locale, which type the keys. Never when they are not loaded. */
export type DefaultMessages<D extends string, M> = D extends keyof M
	? M[D]
	: never;

/** Makes messages of a locale that is not in the config a type error. */
type UnknownLocales<L extends string, M> = Readonly<
	Record<Exclude<keyof M, L>, never>
>;

/** What `createTranslator` needs. */
export type TranslatorOptions<
	L extends string,
	D extends L,
	M extends LoadedMessages<L>,
	Group extends MessageGroup<DefaultMessages<D, M>>,
> = {
	/** The config of the app. */
	readonly config: Config<L, D>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
	/** Time zone of the reader, such as `Asia/Tokyo`. The one of the config when it is unknown or wrong. */
	readonly timeZone?: string | undefined;
	/** The messages of that locale, and of those it falls back to. */
	readonly messages: M & UnknownLocales<L, M>;
	/** A group to look in, such as `cart`, so its keys can be written without it. */
	readonly namespace?: Group;
};
