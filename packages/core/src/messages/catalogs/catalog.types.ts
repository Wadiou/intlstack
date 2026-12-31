import type { Config } from "../../config/config.types.ts";
import type { Formats } from "../../formats/styles.types.ts";
import type { Formatter } from "../../formatter/formatter.types.ts";
import type { Translate } from "../translator/translator.types.ts";
import type { StoredCatalog } from "./catalog-store.ts";
import type { MessageKey } from "./messages.types.ts";
import type {
	LoadedMessages,
	MessagesFrom,
	MessageSources,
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
export type CatalogReader<
	Locale extends string,
	Default extends Locale,
	Sources extends MessageSources<Locale>,
	AppFormats extends Formats,
> = {
	/** The messages of the locale and its fallbacks, to send them to the browser. */
	readonly messages: HydrationMessages<Sources, Default>;
	readonly locale: Locale;
	readonly timeZone: string | undefined;
	readonly t: Translate<
		MessageKey<SourceFrom<Default, Sources>>,
		SourceFrom<Default, Sources>
	>;
	readonly format: Formatter<AppFormats>;
};

/**
 * The messages of a locale and its fallbacks. Only those of the default locale are always there.
 *
 * **Example** (`en` is the default locale, and `fr` is downloaded)
 *
 * ```ts
 * type Content = HydrationMessages<
 * 	{ en: { title: string }; fr: () => Promise<{ title: string }> },
 * 	"en"
 * >;
 * // => { en: { title: string }; fr?: { title: string } }
 * ```
 */
type HydrationMessages<Sources, Default extends string> = {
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
 * type Included = CatalogResult<{ en: { title: string } }, Tools>; // => Tools
 * type Downloaded = CatalogResult<{ en: () => Promise<{ title: string }> }, Tools>; // => Promise<Tools>
 * ```
 */
type CatalogResult<Sources, Tools> =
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
	) => CatalogResult<
		Sources,
		CatalogReader<Locale, Default, Sources, AppFormats>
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
