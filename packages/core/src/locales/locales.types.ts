/**
 * The language of a locale, which is its first part.
 *
 * **Example** (With and without a region)
 *
 * ```ts
 * type Chinese = Language<"zh-HK">; // => "zh"
 * type French = Language<"fr">; // => "fr"
 * ```
 */
type Language<Locale extends string> = Locale extends `${infer First}-${string}`
	? First
	: Locale;

/**
 * The text when it has two or three characters, or never.
 *
 * **Example** (Two that pass, and one that does not)
 *
 * ```ts
 * type Good = TwoOrThree<"en" | "yue">; // => "en" | "yue"
 * type Bad = TwoOrThree<"english">; // => never
 * ```
 */
type TwoOrThree<Text extends string> =
	Text extends `${infer _First}${infer _Second}${infer Rest}`
		? Rest extends `${infer _Third}${infer Extra}`
			? Extra extends ""
				? Text
				: never
			: Text
		: never;

/**
 * A locale when it looks like one, or never.
 *
 * **Details**
 *
 * It looks at the language, which has two or three letters. There is no list of languages, so a rare one is never
 * refused. A locale that is only known when the app runs is a plain string, and passes. `defineConfig`
 * then checks all of them for real.
 *
 * **Example** (Two that pass, two that do not, and one not known yet)
 *
 * ```ts
 * type Good = LocaleTag<"en" | "zh-Hant-HK">;
 * // => "en" | "zh-Hant-HK"
 *
 * type Bad = LocaleTag<"english" | "en_US">;
 * // => never
 *
 * type Loaded = LocaleTag<string>;
 * // => string
 * ```
 *
 * @template Locale - Locales to check
 */
export type LocaleTag<Locale extends string> = string extends Locale
	? Locale
	: Locale extends string
		? [TwoOrThree<Language<Locale>>] extends [never]
			? never
			: Locale
		: never;

/**
 * For a locale, the locales to try when a text is missing, in order.
 *
 * **Example** (Catalan readers get Spanish, then French)
 *
 * ```ts
 * const fallback: FallbackMap<"en" | "es" | "fr" | "ca"> = { ca: ["es", "fr"] };
 * ```
 *
 * @template Locale - Locales of the app
 */
export type FallbackMap<Locale extends string> = Readonly<
	Partial<Record<Locale, readonly Locale[]>>
>;

/**
 * The locales of an app.
 *
 * **Example** (Catalan readers get Spanish before English)
 *
 * ```ts
 * const settings: LocaleSettings<"en" | "es" | "ca", "en"> = {
 * 	locales: ["en", "es", "ca"],
 * 	defaultLocale: "en",
 * 	fallback: { ca: ["es"] },
 * };
 * ```
 *
 * @template Locale - Every locale, as literals such as `"en" | "fr"`
 * @template Default - The one used when nothing better is found
 */
export type LocaleSettings<
	Locale extends string = string,
	Default extends Locale = Locale,
> = {
	/** Every locale the app has, such as `["en", "fr"]`. */
	readonly locales: readonly Locale[];
	/** The locale used when nothing better is found. Must be in `locales`. */
	readonly defaultLocale: Default;
	/** Locales to try before the parent language and the default. None by default. */
	readonly fallback?: FallbackMap<Locale>;
};

/**
 * The locales of an app after they were checked.
 *
 * **Example** (`fallback` is always there)
 *
 * ```ts
 * const checked: CheckedLocales<"en" | "fr"> = {
 * 	locales: ["en", "fr"],
 * 	defaultLocale: "en",
 * 	fallback: {},
 * };
 * ```
 */
export type CheckedLocales<
	Locale extends string = string,
	Default extends Locale = Locale,
> = Readonly<Required<LocaleSettings<Locale, Default>>>;
