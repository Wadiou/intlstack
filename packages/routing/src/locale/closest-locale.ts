/**
 * A language code, split into its parts.
 *
 * | Code         | language | script | region | hasRegion |
 * | ------------ | -------- | ------ | ------ | --------- |
 * | `fr-CA`      | `fr`     | `Latn` | `CA`   | true      |
 * | `fr`         | `fr`     | `Latn` | `FR`   | false     |
 * | `zh-TW`      | `zh`     | `Hant` | `TW`   | true      |
 * | `zh-Hans`    | `zh`     | `Hans` | `CN`   | false     |
 */
type LanguageParts = {
	/** The code in its standard spelling: `pt-br` becomes `pt-BR`. */
	readonly code: string;
	/** The language alone, such as `fr`. */
	readonly language: string;
	/** The alphabet it is written in, such as `Latn` for Latin. Filled in when the code has none. */
	readonly script: string | undefined;
	/** The country, such as `CA`. Filled in with the usual one when the code has none. */
	readonly region: string | undefined;
	/** Whether the country was in the code, and not filled in. */
	readonly hasRegion: boolean;
};

/**
 * Splits a language code into its parts.
 *
 * @param text - The code, such as `zh-TW`
 * @returns Its parts, or undefined when it is not a language
 */
function parse(text: string): LanguageParts | undefined {
	try {
		const locale = new Intl.Locale(text);
		// Fills in what is usual: "zh-TW" becomes "zh-Hant-TW", and "fr" becomes "fr-Latn-FR".
		const { language, script, region } = locale.maximize();
		return {
			code: locale.toString(),
			language,
			script,
			region,
			hasRegion: locale.region !== undefined,
		};
	} catch {
		// Not a language, such as "*" or a typo.
		return undefined;
	}
}

/**
 * Creates the function that finds the language of an app that suits a reader.
 *
 * **Details**
 *
 * The first language that the app has wins, even in another country. Between several countries, the reader gets their
 * own, then one they also asked for, then the language without a country, and then the first of the app.
 *
 * The script counts before the country: Chinese is written in one way in China, and in another in Taiwan. `Intl` knows
 * which.
 *
 * **Example** (A reader in Taiwan)
 *
 * ```ts
 * const closestLocale = createClosestLocale(["en", "zh-Hans", "zh-Hant"]);
 *
 * closestLocale(["zh-TW", "en"]); // => "zh-Hant"
 * ```
 *
 * @internal
 * @param locales - Locales of the app
 * @returns The function. It takes the languages the reader wants, best first, and gives undefined when the app has none
 */
export function createClosestLocale<Locale extends string>(
	locales: readonly Locale[],
): (wanted: readonly string[]) => Locale | undefined {
	// The languages of the app, with their parts. They are read once, and not on every request.
	// For ["en", "fr", "fr-FR"]:
	// [
	//   { locale: "en",    language: "en", script: "Latn", region: "US", hasRegion: false, code: "en" },
	//   { locale: "fr",    language: "fr", script: "Latn", region: "FR", hasRegion: false, code: "fr" },
	//   { locale: "fr-FR", language: "fr", script: "Latn", region: "FR", hasRegion: true,  code: "fr-FR" },
	// ]
	const appLocales = locales.flatMap((locale) => {
		const parts = parse(locale);
		return parts ? [{ locale, ...parts }] : [];
	});

	return (wanted) => {
		// The languages of the reader, with their parts, best first.
		// For ["fr-CA", "en"]:
		// [
		//   { language: "fr", script: "Latn", region: "CA", hasRegion: true,  code: "fr-CA" },
		//   { language: "en", script: "Latn", region: "US", hasRegion: false, code: "en" },
		// ]
		const wants = wanted.flatMap((text) => parse(text) ?? []);

		// Below, `want` is "fr-CA" first. "en" is only tried if the app has no French.
		for (const want of wants) {
			// Step 1: the same language. "fr" and "fr-FR" stay, and "en" goes.
			const sameLanguage = appLocales.filter(
				(app) => app.language === want.language,
			);

			// Step 2: the same alphabet, when the app has it. Both are "Latn", so both stay.
			// It counts for Chinese: "zh-TW" is "Hant", so "zh-Hant" stays, and "zh-Hans" goes.
			const sameScript = sameLanguage.filter(
				(app) => app.script === want.script,
			);
			const close = sameScript.length > 0 ? sameScript : sameLanguage;

			// Step 3: the best of those left. The first rule that finds one wins. Here, it is rule 4: "fr".
			const best =
				// 1. The very same code: "en-GB" gets "en-GB".
				close.find((app) => app.code === want.code) ??
				// 2. The same country: "pt" gets "pt-BR", because its usual country is Brazil.
				close.find((app) => app.region === want.region) ??
				// 3. One the reader also asked for: "en-AU", then "en-GB", gets "en-GB".
				wants.flatMap(
					({ code }) => close.find((app) => app.code === code) ?? [],
				)[0] ??
				// 4. One without a country: "fr-CA" gets "fr", and not "fr-FR".
				close.find((app) => !app.hasRegion) ??
				// 5. Any that is left: "fr-CA" gets "fr-FR" when the app has no "fr".
				close[0];
			if (best) return best.locale;
		}
	};
}
