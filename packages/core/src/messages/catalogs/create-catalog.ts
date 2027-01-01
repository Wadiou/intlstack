import type { Config } from "../../config/config.types.ts";
import { readerTimeZone } from "../../config/reader-time-zone.ts";
import type { Formats } from "../../formats/styles.types.ts";
import { createFormatter } from "../../formatter/formatter.wiring.ts";
import { fallbackChain } from "../../locales/fallback-chain.ts";
import { translatorFor } from "../messages.wiring.ts";
import { type Bundles, type BundleSources, bundleStore } from "./bundles.ts";
import { catalogStore } from "./catalog-store.ts";
import type { Catalog, CatalogReader } from "./catalog.types.ts";
import { createMessageStore, captureMessages } from "./message-store.ts";
import type { MessageKey } from "./messages.types.ts";
import type {
	LoadedMessages,
	MessageSources,
	OnlyLocales,
	SourceFrom,
} from "./sources.types.ts";

/**
 * Make one catalog from named catalogs. Only the parent chooses the fallback order and formats.
 *
 * @param options - Parent configuration and named child catalogs
 * @param options.config - Configuration of the parent
 * @param options.bundles - One catalog per namespace
 * @param options.messages - Omit when using bundles
 * @returns A catalog with keys such as `checkout.pay`
 */
export function createCatalog<
	Locale extends string,
	Default extends Locale,
	const Parts extends Bundles<NoInfer<Locale>>,
	AppFormats extends Formats = Formats,
>(options: {
	readonly config: Config<Locale, Default, AppFormats>;
	readonly bundles: Parts;
	readonly messages?: never;
}): Catalog<Locale, Default, BundleSources<Locale, Parts>, AppFormats>;

/**
 * Creates the messages of an app once, for all its requests, emails and jobs.
 *
 * **Details**
 *
 * Each locale is downloaded once, then kept. A failed download is tried again by the next call.
 *
 * When every locale is included, `forLocale` answers at once. When one is a function, it gives a promise.
 *
 * **Example** (Messages included in the app)
 *
 * ```ts
 * const catalog = createCatalog({ config, messages: { en, fr } });
 * const { t } = catalog.forLocale("fr");
 * ```
 *
 * **Example** (French is downloaded)
 *
 * ```ts
 * const catalog = createCatalog({
 * 	config,
 * 	messages: { en, fr: () => import("./fr.json") },
 * });
 * const { t, format } = await catalog.forLocale("fr", { timeZone: "Europe/Paris" });
 * ```
 *
 * @param options - Config and messages
 * @param options.config - The config of the app
 * @param options.messages - The messages of each locale, or a function that downloads them
 * @param options.bundles - Omit when using messages
 * @returns The catalog
 */
export function createCatalog<
	Locale extends string,
	Default extends Locale,
	const Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
>(options: {
	readonly config: Config<Locale, Default, AppFormats>;
	readonly messages: Sources & OnlyLocales<Locale, Sources>;
	readonly bundles?: never;
}): Catalog<Locale, Default, Sources, AppFormats>;

export function createCatalog<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats,
>(
	options: {
		readonly config: Config<Locale, Default, AppFormats>;
	} & ({ readonly messages: Sources } | { readonly bundles: Bundles<Locale> }),
): Catalog<Locale, Default, Sources, AppFormats> {
	/** The keys of the app. */
	type Key = MessageKey<SourceFrom<Default, Sources>>;

	/** Catalog with the inferred sources and format names. */
	type AppCatalog = Catalog<Locale, Default, Sources, AppFormats>;
	/** Fixed reader after any lazy sources have loaded. */
	type Reader = CatalogReader<Locale, Default, Sources, AppFormats>;
	const { config } = options;
	const store =
		"bundles" in options
			? bundleStore(options.bundles)
			: createMessageStore<Locale>(config.locales, options.messages);

	return {
		config,
		[catalogStore]: store,
		invalidate: store.invalidate,
		// The return type depends on the original sources, even after all downloads finish.
		forLocale: ((locale, { timeZone: requestedTimeZone } = {}) => {
			const chain = fallbackChain(config, locale);
			const createReader = (): Reader => {
				// Checked here once, so a wrong time zone is reported once, and `t` and `format` use the same one.
				const timeZone = readerTimeZone(config, {
					locale,
					timeZone: requestedTimeZone,
				});
				const messagesByLocale: LoadedMessages<string> = captureMessages(
					store,
					chain,
				);

				return Object.freeze({
					locale,
					timeZone,
					messages: messagesByLocale as Reader["messages"],
					t: translatorFor<Locale, Key>(
						{ config, locale, messages: messagesByLocale },
						chain,
						timeZone,
					),
					format: createFormatter({ config, locale, timeZone }),
				});
			};

			return store.included
				? createReader()
				: store.load(chain).then(createReader);
		}) as AppCatalog["forLocale"],
	};
}
