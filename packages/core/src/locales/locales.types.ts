/** For a locale, the locales to try when a text is missing, in order: `{ ca: ["es", "fr"] }`. */
export type FallbackMap<L extends string> = Readonly<
	Partial<Record<L, readonly L[]>>
>;

/** The locales of an app. `L` is the name of every locale, and `D` the name of the default one. */
export type LocaleSettings<L extends string = string, D extends L = L> = {
	/** Every locale the app has, such as `["en", "fr"]`. */
	readonly locales: readonly L[];
	/** The locale used when nothing better is found. Must be in `locales`. */
	readonly defaultLocale: D;
	/** Locales to try before the parent language and the default. None by default. */
	readonly fallback?: FallbackMap<L>;
};

/** The locales of an app after they were checked. */
export type CheckedLocales<
	L extends string = string,
	D extends L = L,
> = Readonly<Required<LocaleSettings<L, D>>>;
