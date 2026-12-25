import type { Behaviour } from "./config.types.ts";

/** The part of a config that decides how values are written. */
export type FormatSettings = Partial<Pick<Behaviour, "formats">>;

/**
 * Makes something once for each time zone, and keeps it.
 *
 * Only give it checked names, so a request cannot fill it with wrong ones.
 *
 * @internal
 * @param create - Makes it for one time zone, or for that of the machine when there is none
 * @returns The function that finds it, or makes it the first time
 */
export function perTimeZone<Made>(
	create: (timeZone: string | undefined) => Made,
): (timeZone: string | undefined) => Made {
	const made = new Map<string | undefined, Made>();
	return (timeZone) => {
		let found = made.get(timeZone);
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
 * @internal
 * @param create - Makes it for one locale
 * @returns The function that finds it, or makes it the first time
 */
export function perLocale<Made>(
	create: (config: FormatSettings, locale: string) => Made,
): (config: FormatSettings, locale: string) => Made {
	const made = new WeakMap<FormatSettings, Map<string, Made>>();
	return (config, locale) => {
		let byLocale = made.get(config);
		if (!byLocale) {
			byLocale = new Map();
			made.set(config, byLocale);
		}
		let found = byLocale.get(locale);
		if (found === undefined) {
			found = create(config, locale);
			byLocale.set(locale, found);
		}
		return found;
	};
}
