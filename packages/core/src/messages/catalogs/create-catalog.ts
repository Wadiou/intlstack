import type { Config } from "../../config/config.types.ts";
import { readerTimeZone } from "../../config/reader-time-zone.ts";
import type { Formats } from "../../formats/styles.types.ts";
import type { Formatter } from "../../formatter/formatter.types.ts";
import { createFormatter } from "../../formatter/formatter.wiring.ts";
import { fallbackChain } from "../../locales/fallback-chain.ts";
import { translatorFor } from "../messages.wiring.ts";
import type {
	LoadedMessages,
	Translate,
} from "../translator/translator.types.ts";
import type { MessageKey } from "./catalogs.types.ts";
import {
	catalogStore,
	createMessageStore,
	type MessageStore,
} from "./message-store.ts";
import type {
	MessagesFrom,
	MessageSources,
	OnlyLocales,
	SourceFrom,
} from "./sources.types.ts";

/** The settings for one request or job. */
type Reader<Locale extends string> = {
	readonly locale: Locale;
	readonly timeZone?: string | undefined;
};

/** Translation and formatting for one reader, independent of later requests. */
type Fixed<
	Locale extends string,
	Key extends string,
	AppFormats extends Formats,
> = {
	readonly locale: Locale;
	readonly timeZone: string | undefined;
	readonly t: Translate<Key>;
	readonly format: Formatter<AppFormats>;
};

/** A requested locale and its fallbacks. The default is always in the chain. */
type Loaded<Sources, Default extends string> = {
	readonly [
		Key in keyof Sources as [Default] extends [Key] ? Key : never
	]: MessagesFrom<Sources[Key]>;
} & {
	readonly [
		Key in keyof Sources as [Default] extends [Key] ? never : Key
	]?: MessagesFrom<Sources[Key]>;
};

/** The tools a catalog prepares for one reader. */
type Tools<
	Locale extends string,
	Default extends Locale,
	Sources,
	AppFormats extends Formats,
> = Fixed<Locale, MessageKey<SourceFrom<Default, Sources>>, AppFormats>;

/** One set of shared messages, independent of any current language. */
export type Catalog<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
> = {
	readonly config: Config<Locale, Default, AppFormats>;
	readonly [catalogStore]: MessageStore<Locale>;
	/** Load the requested messages and their fallbacks. */
	readonly load: (locale: Locale) => Promise<Loaded<Sources, Default>>;
	/** Prepare a translator and formatter after all required downloads finish. */
	readonly get: (
		reader: Reader<Locale>,
	) => Promise<Tools<Locale, Default, Sources, AppFormats>>;
};

/** Synchronous access is safe only if every source was supplied as data. */
export type StaticCatalog<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
> = Catalog<Locale, Default, Sources, AppFormats> & {
	readonly getSync: (
		reader: Reader<Locale>,
	) => Tools<Locale, Default, Sources, AppFormats>;
};

/** Select the public surface from the kind of sources the caller supplied. */
type CatalogFor<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats,
> =
	Sources extends LoadedMessages<Locale>
		? StaticCatalog<Locale, Default, Sources, AppFormats>
		: Catalog<Locale, Default, Sources, AppFormats>;

/**
 * Shares message downloads between readers without keeping a current locale.
 *
 * **Example** (French on demand)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const catalog = createCatalog({
 *   config,
 *   messages: { en: { title: "Shop" }, fr: () => import("./fr.json") },
 * });
 * const { t, format } = await catalog.get({ locale: "fr" });
 * ```
 *
 * @param options - Shared settings and message sources
 * @param options.config - The application's settings
 * @param options.messages - Messages or loaders keyed by supported locale
 * @returns A catalog that retains successful downloads for its lifetime
 */
export function createCatalog<
	Locale extends string,
	Default extends Locale,
	const Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
>(options: {
	readonly config: Config<Locale, Default, AppFormats>;
	readonly messages: Sources & OnlyLocales<Locale, Sources>;
}): CatalogFor<Locale, Default, Sources, AppFormats> {
	const { config, messages } = options;
	const store = createMessageStore<Locale>(config.locales, messages);

	/**
	 * Loads the requested locale and its fallbacks together.
	 *
	 * @param locale - A supported locale
	 * @returns Only the catalogs needed by this reader
	 * @throws LOAD_FAILED when a source fails. A later call can retry it.
	 */
	async function load(locale: Locale): Promise<Loaded<Sources, Default>> {
		const chain = fallbackChain(config, locale);
		await store.load(chain);
		const loaded = store.loaded();
		// Other readers may have loaded more languages while this one waited.
		return Object.fromEntries(
			chain
				.filter((key) => loaded[key] !== undefined)
				.map((key) => [key, loaded[key]]),
		) as Loaded<Sources, Default>;
	}

	/** Keys of the default messages, including those returned by a loader. */
	type Key = MessageKey<SourceFrom<Default, Sources>>;

	/**
	 * Binds both tools to the same reader once the messages are available.
	 *
	 * @param reader - The locale and optional time zone
	 * @returns Fixed tools for this reader
	 */
	function getSync(reader: Reader<Locale>): Fixed<Locale, Key, AppFormats> {
		const { locale } = reader;
		// Validate once so a bad zone triggers one report and both tools use the same fallback.
		const timeZone = readerTimeZone(config, reader);
		const resolved = { config, locale, timeZone };
		return Object.freeze({
			locale,
			timeZone,
			t: translatorFor<Locale, Key>({ ...resolved, messages: store.loaded() }),
			format: createFormatter(resolved),
		});
	}

	/**
	 * Waits for the locale and all its fallbacks before binding the tools.
	 *
	 * @param reader - The locale and optional time zone
	 * @returns A fixed translator and formatter
	 */
	async function get(reader: Reader<Locale>) {
		const { locale, timeZone } = reader;
		await store.load(fallbackChain(config, locale));
		return getSync({ locale, timeZone });
	}

	// A lazy catalog keeps the same API even after every source has loaded.
	const catalog = { config, load, get, [catalogStore]: store };
	return (
		store.has(config.locales) ? { ...catalog, getSync } : catalog
	) as CatalogFor<Locale, Default, Sources, AppFormats>;
}
