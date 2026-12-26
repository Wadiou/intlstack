import type { Behaviour } from "./config.types.ts";

/**
 * The part of a config that decides how values are written.
 *
 * **Example** (One style for prices)
 *
 * ```ts
 * const settings: FormatSettings = {
 * 	formats: { number: { money: { style: "currency", currency: "EUR" } } },
 * };
 * ```
 */
export type FormatSettings = Partial<Pick<Behaviour, "formats">>;

/**
 * Makes something once for each time zone, and keeps it.
 *
 * Only give it checked names, so a request cannot fill it with wrong ones.
 *
 * **Example** (The same object for the same time zone)
 *
 * ```ts
 * const formatOf = perTimeZone(
 * 	(timeZone) => new Intl.DateTimeFormat("en", { timeZone }),
 * );
 *
 * formatOf("Asia/Tokyo") === formatOf("Asia/Tokyo"); // => true
 * formatOf("Asia/Tokyo") === formatOf("Europe/Paris"); // => false
 * ```
 *
 * @internal
 * @param create - Makes it for one time zone, or for that of the machine when there is none
 * @returns The function that finds it, or makes it the first time
 */
export function perTimeZone<Made>(
	create: (timeZone: string | undefined) => Made,
): (timeZone: string | undefined) => Made {
	// "Asia/Tokyo" => what `create` made for it
	const made = new Map<string | undefined, Made>();

	return (timeZone) => {
		let found = made.get(timeZone);

		// The first time: makes it, and keeps it.
		if (found === undefined) {
			found = create(timeZone);
			made.set(timeZone, found);
		}

		return found;
	};
}

/**
 * Makes something once for each locale of a config, and keeps it.
 *
 * **Details**
 *
 * An app has one config and serves many requests, so what is slow to build is kept with the config, and freed
 * with it.
 *
 * **Example** (The same object for the same config and locale)
 *
 * ```ts
 * const rulesOf = perLocale((_, locale) => new Intl.PluralRules(locale));
 * const config = { formats: {} };
 *
 * rulesOf(config, "fr") === rulesOf(config, "fr"); // => true
 * rulesOf(config, "fr") === rulesOf({ formats: {} }, "fr"); // => false
 * ```
 *
 * @internal
 * @param create - Makes it for one locale
 * @returns The function that finds it, or makes it the first time
 */
export function perLocale<Made>(
	create: (config: FormatSettings, locale: string) => Made,
): (config: FormatSettings, locale: string) => Made {
	// config => { "fr" => what `create` made for it }. A `WeakMap`, so it is freed with the config.
	const made = new WeakMap<FormatSettings, Map<string, Made>>();

	return (config, locale) => {
		// What is kept for this config.
		let byLocale = made.get(config);
		if (!byLocale) {
			byLocale = new Map();
			made.set(config, byLocale);
		}

		// What is kept for this locale.
		let found = byLocale.get(locale);

		// The first time: makes it, and keeps it.
		if (found === undefined) {
			found = create(config, locale);
			byLocale.set(locale, found);
		}

		return found;
	};
}
