import type { MessageNode } from "../parsing/parsing.types.ts";
import { chooseCase, choosePlural } from "./choose-case.ts";
import type { MessageFormats, Values } from "./formatting.types.ts";
import { readDate, readNumber, readValue } from "./read-value.ts";

/**
 * Writes one part of a message.
 *
 * @param node - The part
 * @param values - Values given for the message
 * @param formats - How the locale writes numbers and dates
 * @param count - What `#` shows, which is the number of the closest plural
 * @returns Its text
 */
function formatNode(
	node: MessageNode,
	values: Values,
	formats: MessageFormats,
	count: number,
): string {
	switch (node.type) {
		case "text": {
			return node.value;
		}
		case "count": {
			return formats.number(count);
		}
		case "value": {
			const value = readValue(values, node.name);
			return value instanceof Date ? formats.date(value) : String(value);
		}
		case "number": {
			return formats.number(readNumber(values, node.name), node.style);
		}
		case "date": {
			return formats.date(readDate(values, node.name), node.style);
		}
		case "time": {
			return formats.time(readDate(values, node.name), node.style);
		}
		case "select": {
			const key = String(readValue(values, node.name));
			return formatMessage(chooseCase(node.cases, key), values, formats, count);
		}
		case "plural": {
			const value = readNumber(values, node.name);
			const chosen = choosePlural(node, value, formats.plural);
			return formatMessage(chosen.nodes, values, formats, chosen.count);
		}
	}
}

/**
 * Writes a parsed message as text.
 *
 * @internal
 * @param nodes - Parts of the message
 * @param values - Values given for it
 * @param formats - How the locale writes numbers and dates
 * @param count - What `#` shows. Only used inside a plural
 * @returns The text
 * @throws `MISSING_VALUE`, `INVALID_VALUE` or `UNKNOWN_FORMAT`
 */
export function formatMessage(
	nodes: readonly MessageNode[],
	values: Values,
	formats: MessageFormats,
	count = 0,
): string {
	let text = "";
	for (const node of nodes) text += formatNode(node, values, formats, count);
	return text;
}
