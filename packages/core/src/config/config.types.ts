import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { TimeZone } from "../core/intl/intl-names.types.ts";
import type { Formats } from "../formats/styles.types.ts";
import type {
	CheckedLocales,
	LocaleSettings,
} from "../locales/locales.types.ts";

/**
 * What a problem is about.
 *
 * **Example** (A text of the cart, for a French reader)
 *
 * ```ts
 * const context: ProblemContext = { key: "cart.items", locale: "fr" };
 * ```
 */
export type ProblemContext = {
	/** Key that was asked for, such as `cart.items`. Undefined when a formatter was used without a message. */
	readonly key: string | undefined;
	/** Locale that was asked for. */
	readonly locale: string;
};

/**
 * Everything `onMissing` is told.
 *
 * **Example** (Showing which text is missing, and in which language)
 *
 * ```ts
 * const onMissing = ({ key, locale }: MissingContext): string =>
 * 	`[${locale}: ${key}]`;
 * ```
 */
export type MissingContext = ProblemContext & {
	/** Key that was asked for, such as `cart.items`. */
	readonly key: string;
	/** What went wrong. Its code is `MISSING_MESSAGE` when no locale has the text. */
	readonly error: IntlstackError;
};

/**
 * What an app can choose besides its locales.
 *
 * **Example** (An app that sends its problems to a log)
 *
 * ```ts
 * const behaviour: Behaviour = {
 * 	formats: { number: { money: { style: "currency", currency: "EUR" } } },
 * 	timeZone: "Europe/Paris",
 * 	onError: (error, { key }) => console.warn(error.code, key),
 * 	onMissing: ({ key }) => `[${key}]`,
 * };
 * ```
 */
export type Behaviour = {
	/** Optional engine for ICU skeletons that go beyond the platform Intl options. */
	readonly skeletons?: SkeletonFormatter | undefined;
	/** The styles of the app for numbers, dates and times. */
	readonly formats: Formats;
	/** Time zone of readers who have none, such as `Europe/Paris`. Without it, a server and a browser can print different days. */
	readonly timeZone: TimeZone | undefined;
	/** Called when a text is missing or cannot be written. Prints to the console by default. */
	readonly onError: (error: IntlstackError, context: ProblemContext) => void;
	/** Gives the text to show instead. The key by default. */
	readonly onMissing: (context: MissingContext) => string;
};

/**
 * Settings given to `defineConfig`. Only the locales are required.
 *
 * **Example** (Two languages, a time zone, and what to show for a missing text)
 *
 * ```ts
 * const settings: Settings<"en" | "fr", "en"> = {
 * 	locales: ["en", "fr"],
 * 	defaultLocale: "en",
 * 	timeZone: "Europe/Paris",
 * 	onMissing: ({ key }) => `[${key}]`,
 * };
 * ```
 *
 * @template Locale - Locales of the app
 * @template Default - Default locale, one of them
 * @template AppFormats - Styles of the app, with their names
 */
export type Settings<
	Locale extends string = string,
	Default extends Locale = Locale,
	AppFormats extends Formats = Formats,
> = LocaleSettings<Locale, Default> &
	Partial<Omit<Behaviour, "formats">> & {
		/** The styles of the app for numbers, dates and times. */
		readonly formats?: AppFormats;
	};

/**
 * The checked settings of an app. Make it once, in one file, and import it where it is needed.
 *
 * **Example** (A function that takes the config of any app)
 *
 * ```ts
 * function languages(config: Config): string {
 * 	return config.locales.join(", ");
 * }
 * ```
 *
 * @template Locale - Locales of the app
 * @template Default - Default locale, one of them
 * @template AppFormats - Styles of the app, with their names
 */
export type Config<
	Locale extends string = string,
	Default extends Locale = Locale,
	AppFormats extends Formats = Formats,
> = CheckedLocales<Locale, Default> &
	Omit<Behaviour, "formats"> & {
		/** The styles of the app for numbers, dates and times. */
		readonly formats: AppFormats;
	};

/** Formats a raw ICU skeleton in the language of the selected message. */
export type SkeletonFormatter = (
	kind: "number" | "date" | "time",
	pattern: string,
	value: number | bigint,
	locale: string,
	timeZone: string | undefined,
) => string;
