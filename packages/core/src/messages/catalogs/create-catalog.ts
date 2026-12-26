import type { Config } from "../../config/config.types.ts";
import type { Formats } from "../../formats/styles.types.ts";
import { fallbackChain } from "../../locales/fallback-chain.ts";
import { createMessageStore } from "./message-store.ts";
import type {
	MessagesFrom,
	MessageSources,
	OnlyLocales,
} from "./sources.types.ts";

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
 * const messages = await catalog.load("fr");
 * const t = createTranslator({ config, messages, locale: "fr" });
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
}) {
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

	return { config, load } as const;
}
