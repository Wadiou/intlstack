import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { MessageNode } from "../parsing/parsing.types.ts";
import type { MessageFormats } from "./formatting.types.ts";
import { readDate, readNumber, readValue } from "./read-value.ts";

/** A part of a message with no other parts inside. */
type Leaf = Exclude<MessageNode, { type: "select" | "plural" | "tag" }>;

/**
 * Writes a part of a message that has no other parts inside.
 *
 * **Example** (A number, and the `#` of a plural)
 *
 * ```ts
 * const formats = {
 * 	...localeFormats({}, "en")(undefined),
 * 	plural: createPluralSelect("en"),
 * };
 *
 * formatLeaf({ type: "number", name: "price" }, { price: 1234.5 }, formats, 0); // => "1,234.5"
 * formatLeaf({ type: "count" }, {}, formats, 3); // => "3"
 * ```
 *
 * @internal
 * @param node - The part
 * @param values - Values given for the message
 * @param formats - How the locale writes numbers and dates
 * @param count - What `#` shows, which is the number of the closest plural
 * @returns Its text
 * @throws `MISSING_VALUE`, `INVALID_VALUE` or `UNKNOWN_FORMAT`
 */
export function formatLeaf(
	node: Leaf,
	values: Readonly<Record<string, unknown>>,
	formats: MessageFormats,
	count: number | bigint,
): string {
	switch (node.type) {
		// "Hi "
		case "text": {
			return node.value;
		}

		// "#", which shows the number of the plural.
		case "count": {
			return formats.number(count);
		}

		// "{name}". A date is written with its default style.
		case "value": {
			const value = readValue(values, node.name);

			return value instanceof Date ? formats.date(value) : String(value);
		}

		// The configured formatter receives the original ICU skeleton.
		case "skeleton": {
			if (!formats.skeleton)
				throw new IntlstackError("INVALID_MESSAGE", { detail: node.pattern });
			const value =
				node.kind === "number"
					? readNumber(values, node.name)
					: Number(readDate(values, node.name));
			return formats.skeleton(node.kind, node.pattern, value);
		}

		// "{price, number, money}"
		case "number": {
			return formats.number(readNumber(values, node.name), node.style);
		}

		// "{day, date, long}"
		case "date": {
			return formats.date(readDate(values, node.name), node.style);
		}

		// "{day, time, short}"
		case "time": {
			return formats.time(readDate(values, node.name), node.style);
		}
	}
}
