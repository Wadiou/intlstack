import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { Value } from "./formatting.types.ts";

/** Anything an app may have passed, by name. */
type Given = Readonly<Record<string, unknown>>;

/**
 * Reads a value that can have any type.
 *
 * **Example** (A value that is there, and one that is not)
 *
 * ```ts
 * readValue({ name: "Sam" }, "name"); // => "Sam"
 * readValue({}, "name"); // throws MISSING_VALUE
 * ```
 *
 * @internal
 * @param values - Values given for the message
 * @param name - Name used in the message
 * @returns The value
 * @throws `MISSING_VALUE` when there is none
 */
export function readValue(values: Given, name: string): Value {
	const value = values[name];
	switch (typeof value) {
		case "string":
		case "number":
		case "bigint":
		case "boolean": {
			return value;
		}

		default: {
			// A name such as "toString" finds a function that every object has, which is not a value.
			if (value instanceof Date) return value;

			throw new IntlstackError("MISSING_VALUE", { detail: name });
		}
	}
}

/**
 * Reads a value that must be a number.
 *
 * **Example** (A number, and a text that looks like one)
 *
 * ```ts
 * readNumber({ count: 3 }, "count"); // => 3
 * readNumber({ count: "3" }, "count"); // throws INVALID_VALUE
 * ```
 *
 * @internal
 * @param values - Values given for the message
 * @param name - Name used in the message
 * @returns The number
 * @throws `MISSING_VALUE` when there is none, `INVALID_VALUE` when it is something else
 */
export function readNumber(values: Given, name: string): number | bigint {
	const value = readValue(values, name);

	if (typeof value === "number" || typeof value === "bigint") return value;

	// "3" is a string, not a number.
	throw new IntlstackError("INVALID_VALUE", { detail: name });
}

/**
 * Reads a value that must be a date, or a number of milliseconds.
 *
 * **Example** (Milliseconds, and a text that looks like a date)
 *
 * ```ts
 * readDate({ day: 1767571200000 }, "day"); // => 1767571200000
 * readDate({ day: "2026-01-05" }, "day"); // throws INVALID_VALUE
 * ```
 *
 * @internal
 * @param values - Values given for the message
 * @param name - Name used in the message
 * @returns The date
 * @throws `MISSING_VALUE` when there is none, `INVALID_VALUE` when it is something else
 */
export function readDate(values: Given, name: string): Date | number {
	const value = readValue(values, name);

	if (value instanceof Date || typeof value === "number") return value;

	// "2026-01-05" is a string, not a date.
	throw new IntlstackError("INVALID_VALUE", { detail: name });
}
