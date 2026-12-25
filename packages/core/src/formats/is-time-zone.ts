import type { TimeZone } from "../core/intl/intl-names.types.ts";
import { checkTimeZone } from "./check-time-zone.ts";

/**
 * Tells whether a text is a time zone, such as one from a form or an environment variable.
 *
 * **Example** (The zone of a server)
 *
 * ```ts
 * const zone = "Europe/Paris";
 *
 * isTimeZone(zone); // => true
 * isTimeZone("Europe/Pariss"); // => false
 * ```
 *
 * @param name - Any text
 * @returns Whether `Intl` knows it
 */
export function isTimeZone(name: string): name is TimeZone {
	try {
		return checkTimeZone(name) !== "";
	} catch {
		return false;
	}
}
