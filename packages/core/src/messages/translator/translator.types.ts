import type { Config } from "../../config/config.types.ts";
import type { Messages } from "../catalogs/catalogs.types.ts";
import type { Values } from "../formatting/formatting.types.ts";

/** Gives the text of a key in one locale. `values` fills in the message. */
export type Translate<Key extends string = string> = (
	key: Key,
	values?: Values,
) => string;

/** The messages an app has loaded, by locale. */
export type LoadedMessages<L extends string> = Readonly<
	Partial<Record<L, Messages>>
>;

/** What `createTranslator` needs. */
export type TranslatorOptions<
	L extends string,
	D extends L,
	M extends LoadedMessages<L>,
> = {
	/** The config of the app. */
	readonly config: Config<L, D>;
	/** Locale of the reader. It can be any string, such as one from a request. */
	readonly locale: string;
	/** The messages of that locale, and of those it falls back to. */
	readonly messages: M;
};
