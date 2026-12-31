import type { MessageNode } from "../parsing/parsing.types.ts";
import { chooseCase } from "./choose-case.ts";
import { formatLeaf } from "./format-leaf.ts";
import type { MessageFormats, Values } from "./formatting.types.ts";

/**
 * Writes a parsed message as text.
 *
 * **Example** (A plural)
 *
 * ```ts
 * const nodes = parseMessage("{n, plural, one {# item} other {# items}}");
 * const formats = {
 * 	...localeFormats({}, "en")(undefined),
 * 	plural: createPluralSelect("en"),
 * };
 *
 * formatMessage(nodes, { n: 3 }, formats); // => "3 items"
 * ```
 *
 * @internal
 * @param nodes - Parts of the message
 * @param values - Values given for it
 * @param formats - How the locale writes numbers and dates
 * @param count - What `#` shows. Only used inside a plural
 * @returns The text. Of a tag, only what is inside it
 * @throws `MISSING_VALUE`, `INVALID_VALUE` or `UNKNOWN_FORMAT`
 */
export function formatMessage(
	nodes: readonly MessageNode[],
	values: Values,
	formats: MessageFormats,
	count: number | bigint = 0,
): string {
	let text = "";

	for (const node of nodes) {
		if (node.type === "select" || node.type === "plural") {
			// Only the case that was chosen, with its own "#".
			const chosen = chooseCase(node, values, formats, count);
			text += formatMessage(chosen.nodes, values, formats, chosen.count);
		} else if (node.type === "tag") {
			// Plain text has no tags: "<b>Hi</b>" => "Hi"
			text += formatMessage(node.nodes, values, formats, count);
		} else {
			// A text, a value, a number or a date.
			text += formatLeaf(node, values, formats, count);
		}
	}

	return text;
}
