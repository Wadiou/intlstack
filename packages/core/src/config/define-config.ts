import { checkLocales } from "../locales/check-locales.ts";
import type { Behaviour, Config, Settings } from "./config.types.ts";

/** Every JavaScript runtime an app can use has it, but the language itself does not promise it. */
declare const console: { readonly error: (problem: unknown) => void };

const defaults: Behaviour = {
	formats: {},
	timeZone: undefined,
	onError: (error) => {
		console.error(error);
	},
	onMissing: ({ key }) => key,
};

/**
 * Checks the settings of an app and returns them as a frozen config.
 *
 * **Details**
 *
 * This is the only place where intlstack is set up. Only the locales are required. Their names are kept as
 * literal types, so a default or fallback that is not in `locales` is a type error before it is a runtime one.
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
 * @throws `NO_LOCALES`, `INVALID_LOCALE`, `DUPLICATE_LOCALE`, `UNKNOWN_DEFAULT_LOCALE` or
 * `UNKNOWN_FALLBACK_LOCALE`
 */
export function defineConfig<const L extends string, const D extends L>(
	settings: Settings<L, D>,
): Config<L, D> {
	return Object.freeze({
		...checkLocales(settings),
		formats: settings.formats ?? defaults.formats,
		timeZone: settings.timeZone,
		onError: settings.onError ?? defaults.onError,
		onMissing: settings.onMissing ?? defaults.onMissing,
	});
}
