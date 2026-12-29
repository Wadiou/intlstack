import { checkTimeZone } from "../formats/check-time-zone.ts";
import type { Formats } from "../formats/styles.types.ts";
import { checkLocales } from "../locales/check-locales.ts";
import type { LocaleTag } from "../locales/locales.types.ts";
import type { Behaviour, Config, Settings } from "./config.types.ts";

/** Most JavaScript engines have it, but the language does not promise it, and Hermes alone does not. */
declare const console:
	| { readonly error: (problem: unknown) => void }
	| undefined;

const defaults: Pick<Behaviour, "onError" | "onMissing"> = {
	onError: (error) => {
		// Without `typeof`, a name that does not exist is an error of its own.
		// oxlint-disable-next-line unicorn/no-typeof-undefined
		if (typeof console !== "undefined") console.error(error);
	},
	onMissing: ({ key }) => key,
};

/**
 * Checks the settings of an app and returns them as a frozen config.
 *
 * **Details**
 *
 * This is the only place where intlstack is set up. Only the locales are required. Their names, and
 * those of the styles, are kept as literal types, so a wrong one is a type error before it is a runtime one.
 *
 * **Example** (An app in three languages)
 *
 * ```ts
 * export const config = defineConfig({
 * 	locales: ["en", "es", "ca"],
 * 	defaultLocale: "en",
 * 	fallback: { ca: ["es"] },
 * 	timeZone: "Europe/Madrid",
 * 	formats: { number: { money: { style: "currency", currency: "EUR" } } },
 * 	onMissing: ({ key }) => `[${key}]`,
 * });
 *
 * config.defaultLocale; // => "en"
 * ```
 *
 * A text missing in Catalan is shown in Spanish, then in English, and then as `[key]`.
 *
 * @param settings - Locales of the app, and what it wants to change
 * @returns The config, to import wherever a translator is made
 * @throws `NO_LOCALES`, `INVALID_LOCALE`, `DUPLICATE_LOCALE`, `UNKNOWN_DEFAULT_LOCALE`,
 * `UNKNOWN_FALLBACK_LOCALE` or `INVALID_TIME_ZONE`
 */
export function defineConfig<
	const Locale extends string,
	const Default extends Locale,
	NumberName extends string = never,
	DateName extends string = never,
	TimeName extends string = never,
	ListName extends string = never,
	RelativeTimeName extends string = never,
	DisplayNameStyle extends string = never,
>(
	settings: Settings<
		Locale,
		Default,
		Formats<
			NumberName,
			DateName,
			TimeName,
			ListName,
			RelativeTimeName,
			DisplayNameStyle
		>
	> & { readonly locales: readonly LocaleTag<Locale>[] },
): Config<
	Locale,
	Default,
	Formats<
		NumberName,
		DateName,
		TimeName,
		ListName,
		RelativeTimeName,
		DisplayNameStyle
	>
> {
	// A wrong time zone throws here, when the app starts, and not on its first date.
	if (settings.timeZone !== undefined) checkTimeZone(settings.timeZone);

	// Frozen, so no code can change it later.
	return Object.freeze({
		// { locales, defaultLocale, fallback }
		...checkLocales(settings),
		skeletons: settings.skeletons,
		formats: settings.formats ?? {},
		timeZone: settings.timeZone,
		onError: settings.onError ?? defaults.onError,
		onMissing: settings.onMissing ?? defaults.onMissing,
	});
}
