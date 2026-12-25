import type { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { TimeZone } from "../core/intl/intl-names.types.ts";
import type { Formats } from "../formats/formats.types.ts";
import type {
	CheckedLocales,
	LocaleSettings,
} from "../locales/locales.types.ts";

/** What a problem is about. */
export type ProblemContext = {
	/** Key that was asked for, such as `cart.items`. Undefined when a formatter was used without a message. */
	readonly key: string | undefined;
	/** Locale that was asked for. */
	readonly locale: string;
};

/** Everything `onMissing` is told. */
export type MissingContext = ProblemContext & {
	/** Key that was asked for, such as `cart.items`. */
	readonly key: string;
	/** What went wrong. Its code is `MISSING_MESSAGE` when no locale has the text. */
	readonly error: IntlstackError;
};

/** What an app can choose besides its locales. */
export type Behaviour = {
	/** The styles of the app for numbers, dates and times. */
	readonly formats: Formats;
	/** Time zone of readers who have none, such as `Europe/Paris`. Without it, a server and a browser can print different days. */
	readonly timeZone: TimeZone | undefined;
	/** Called when a text is missing or cannot be written. Prints to the console by default. */
	readonly onError: (error: IntlstackError, context: ProblemContext) => void;
	/** Gives the text to show instead. The key by default. */
	readonly onMissing: (context: MissingContext) => string;
};

/** Settings given to `defineConfig`. Only the locales are required. */
export type Settings<
	L extends string = string,
	D extends L = L,
	F extends Formats = Formats,
> = LocaleSettings<L, D> &
	Partial<Omit<Behaviour, "formats">> & {
		/** The styles of the app for numbers, dates and times. */
		readonly formats?: F;
	};

/** The checked settings of an app. Make it once, in one file, and import it where it is needed. */
export type Config<
	L extends string = string,
	D extends L = L,
	F extends Formats = Formats,
> = CheckedLocales<L, D> &
	Omit<Behaviour, "formats"> & {
		/** The styles of the app for numbers, dates and times. */
		readonly formats: F;
	};
