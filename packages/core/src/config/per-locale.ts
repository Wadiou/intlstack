import { memoize } from "../utils/memoize.ts";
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
export type FormatSettings = Partial<Pick<Behaviour, "formats" | "skeletons">>;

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
	// config => its own `memoize`, with a result for each locale. A `WeakMap`, so it is freed with the config.
	const byConfig = new WeakMap<FormatSettings, (locale: string) => Made>();

	return (config, locale) => {
		let ofConfig = byConfig.get(config);

		if (!ofConfig) {
			ofConfig = memoize((name) => create(config, name));
			byConfig.set(config, ofConfig);
		}

		return ofConfig(locale);
	};
}
