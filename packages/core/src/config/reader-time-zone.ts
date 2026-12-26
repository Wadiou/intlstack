import { checkTimeZone } from "../formats/check-time-zone.ts";
import { safe } from "../utils/safe.ts";
import type { Behaviour } from "./config.types.ts";

/** Who reads, and in which time zone. */
type Reader = {
	/** Locale of the reader, which is named in reports. */
	readonly locale: string;
	/** Time zone of the reader, if it is known. */
	readonly timeZone?: string | undefined;
};

/**
 * The names already checked, for each config. Only as `Intl` writes them, so a request cannot fill it with other
 * spellings.
 */
const checked = new WeakMap<object, Set<string>>();

/**
 * Chooses the time zone to write dates in.
 *
 * **Details**
 *
 * The one of the reader can come from a cookie or a profile, so a wrong one never throws: it goes to `onError`,
 * and the one of the config is used.
 *
 * **Example** (A good name, a wrong one, and none)
 *
 * ```ts
 * const config = { timeZone: "Europe/Paris", onError: () => {} } as const;
 *
 * readerTimeZone(config, { locale: "en", timeZone: "Asia/Tokyo" }); // => "Asia/Tokyo"
 * readerTimeZone(config, { locale: "en", timeZone: "Nope/Zone" }); // => "Europe/Paris"
 * readerTimeZone(config, { locale: "en" }); // => "Europe/Paris"
 * ```
 *
 * @internal
 * @param config - The time zone of the app, and where problems go
 * @param reader - Locale and time zone of the reader
 * @returns The time zone, or undefined for that of the machine
 */
export function readerTimeZone(
	config: Pick<Behaviour, "timeZone" | "onError">,
	reader: Reader,
): string | undefined {
	const { locale, timeZone } = reader;

	// Unknown, or the same as the config.
	if (timeZone === undefined || timeZone === config.timeZone) {
		return config.timeZone;
	}

	// The names already checked for this config, such as "Asia/Tokyo". A check is slow, so it is done once.
	const names = checked.get(config) ?? new Set();
	checked.set(config, names);

	if (names.has(timeZone)) return timeZone;

	return safe<string | undefined>({
		name: "timeZone",
		locale,
		// "asia/tokyo" => "Asia/Tokyo"
		run: () => checkTimeZone(timeZone),
		// A wrong name, such as "Nope/Zone": the time zone of the config is used.
		fallback: () => config.timeZone,
		hooks: {
			// Kept, so it is not checked again.
			after: (name) => {
				if (name !== undefined) names.add(name);
			},
			error: config.onError,
		},
	});
}
