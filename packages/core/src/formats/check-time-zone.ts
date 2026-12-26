import { IntlstackError } from "../core/errors/intlstack-error.ts";

/**
 * Checks the name of a time zone.
 *
 * **Details**
 *
 * `Intl` knows the names, so there is no list to keep. Where there is no `Intl`, any name is accepted.
 *
 * **Example** (Another spelling, and a wrong name)
 *
 * ```ts
 * checkTimeZone("europe/paris"); // => "Europe/Paris"
 * checkTimeZone("Nope/Zone"); // throws INVALID_TIME_ZONE
 * ```
 *
 * @internal
 * @param timeZone - The name, such as `Europe/Paris`
 * @returns The name as `Intl` writes it, so `europe/paris` and `Europe/Paris` are the same
 * @throws `INVALID_TIME_ZONE` for a name `Intl` does not know
 */
export function checkTimeZone(timeZone: string): string {
	if (typeof Intl === "undefined") return timeZone;

	try {
		// "europe/paris" => "Europe/Paris". It throws for a name that does not exist.
		return new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions()
			.timeZone;
	} catch (error) {
		throw new IntlstackError("INVALID_TIME_ZONE", {
			detail: timeZone,
			cause: error,
		});
	}
}
