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
import { type Bundles, type BundleSources, bundleStore } from "./bundles.ts";
import { catalogStore, type StoredCatalog } from "./catalog-store.ts";
import type { MessageKey } from "./catalogs.types.ts";
import { createMessageStore, snapshot } from "./message-store.ts";
import type {
	MessagesFrom,
	MessageSources,
	OnlyLocales,
	SourceFrom,
} from "./sources.types.ts";

/**
 * The translator and formatter of one locale. They never change language.
 *
 * **Example** (French)
 *
 * ```ts
 * const { t, format, locale } = await catalog.forLocale("fr");
 *
 * t("title"); // => "Boutique"
 * format.number(1200); // => "1 200"
 * locale; // => "fr"
 * ```
 */
type FixedTools<
	Locale extends string,
	Source,
	AppFormats extends Formats,
	Content,
> = {
	/** The messages of the locale and its fallbacks, to send them to the browser. */
	readonly messages: Content;
	readonly locale: Locale;
	readonly timeZone: string | undefined;
	readonly t: Translate<MessageKey<Source>, Source>;
	readonly format: Formatter<AppFormats>;
};

/**
 * The messages of a locale and its fallbacks. Only those of the default locale are always there.
 *
 * **Example** (`en` is the default locale, and `fr` is downloaded)
 *
 * ```ts
 * type Content = ContentOf<
 * 	{ en: { title: string }; fr: () => Promise<{ title: string }> },
 * 	"en"
 * >;
 * // => { en: { title: string }; fr?: { title: string } }
 * ```
 */
type ContentOf<Sources, Default extends string> = {
	readonly [
		Key in keyof Sources as Key extends Default ? Key : never
	]: MessagesFrom<Sources[Key]>;
} & {
	readonly [
		Key in keyof Sources as Key extends Default ? never : Key
	]?: MessagesFrom<Sources[Key]>;
};

/**
 * What `forLocale` gives: the tools, or a promise of them when a locale is downloaded.
 *
 * **Example** (Included, then downloaded)
 *
 * ```ts
 * type Included = NowOrLater<{ en: { title: string } }, Tools>; // => Tools
 * type Downloaded = NowOrLater<{ en: () => Promise<{ title: string }> }, Tools>; // => Promise<Tools>
 * ```
 */
type NowOrLater<Sources, Tools> =
	Sources extends LoadedMessages<string> ? Tools : Promise<Tools>;

/**
 * The messages of an app, shared by every request. It has no current language.
 *
 * **Example** (One catalog, two requests)
 *
 * ```ts
 * const catalog = createCatalog({ config, messages: { en, fr } });
 *
 * catalog.forLocale("en").t("title"); // => "Shop"
 * catalog.forLocale("fr").t("title"); // => "Boutique"
 * ```
 */
export type Catalog<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats = Formats,
> = StoredCatalog<Locale> & {
	/** The config of the app. */
	readonly config: Config<Locale, Default, AppFormats>;
	/** Reload lazy sources on next access. Existing snapshots remain unchanged. */
	readonly invalidate: (locale?: Locale) => void;
	/** Gives `t` and `format` in one locale. `await` it when a locale is downloaded. */
	readonly forLocale: (
		locale: Locale,
		options?: { readonly timeZone?: string | undefined },
	) => NowOrLater<
		Sources,
		FixedTools<
			Locale,
			SourceFrom<Default, Sources>,
			AppFormats,
			ContentOf<Sources, Default>
		>
	>;
};

/**
 * The type of what `forLocale` gives, to pass `t` and `format` to your own functions.
 *
 * **Example** (A function that writes an email)
 *
 * ```ts
 * type AppTools = LocaleTools<typeof catalog>;
 *
 * function writeEmail({ t }: AppTools) {
 * 	return { subject: t("subject") };
 * }
 *
 * writeEmail(await catalog.forLocale("fr"));
 * ```
 *
 * @template AppCatalog - Type of the catalog of the app
 */
export type LocaleTools<
	AppCatalog extends { readonly forLocale: (locale: never) => unknown },
> = Awaited<ReturnType<AppCatalog["forLocale"]>>;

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

	/** The messages a caller gets. */
	type Content = ContentOf<Sources, Default>;

	/** What a caller gets: `messages`, `t` and `format`. */
	type Tools = FixedTools<
		Locale,
		SourceFrom<Default, Sources>,
		AppFormats,
		Content
	>;

	/** `forLocale`, with or without a promise. */
	type ForLocale = Catalog<Locale, Default, Sources, AppFormats>["forLocale"];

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
		forLocale: ((locale, { timeZone: wantedZone } = {}) => {
			const chain = fallbackChain(config, locale);
			const ready = (): Tools => {
				// Checked here once, so a wrong time zone is reported once, and `t` and `format` use the same one.
				const timeZone = readerTimeZone(config, {
					locale,
					timeZone: wantedZone,
				});
				const loaded: LoadedMessages<string> = snapshot(store, chain);

				return Object.freeze({
					locale,
					timeZone,
					messages: loaded as Content,
					t: translatorFor<Locale, Key>(
						{ config, locale, messages: loaded },
						chain,
						timeZone,
					),
					format: createFormatter({ config, locale, timeZone }),
				});
			};

			return store.included ? ready() : store.load(chain).then(ready);
		}) as ForLocale,
	};
}
