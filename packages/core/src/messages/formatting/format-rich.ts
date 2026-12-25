import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { MessageNode } from "../parsing/parsing.types.ts";
import { chooseCase } from "./choose-case.ts";
import { formatLeaf } from "./format-leaf.ts";
import type { MessageFormats, RichValues } from "./formatting.types.ts";

/**
 * Writes a parsed message as texts, and what the app makes of its tags.
 *
 * **Details**
 *
 * Inner tags are made first, and passed to the function of the tag around them. Texts that follow each other
 * are joined, so the result alternates between texts and what the app made.
 *
 * **Example** (A tag in the middle of a text)
 *
 * ```ts
 * const nodes = parseMessage("Read <b>this</b>.", { tags: true });
 * const formats = {
 * 	...localeFormats({}, "en")(undefined),
 * 	plural: createPluralSelect("en"),
 * };
 * const bold: RenderTag<{ bold: string }> = (children) => ({
 * 	bold: children.join(""),
 * });
 *
 * formatRich(nodes, { b: bold }, formats); // => ["Read ", { bold: "this" }, "."]
 * ```
 *
 * @internal
 * @param nodes - Parts of the message
 * @param values - Values given for it, with a function for each tag
 * @param formats - How the locale writes numbers and dates
 * @param count - What `#` shows. Only used inside a plural
 * @returns The texts and what the app made, in order
 * @throws `MISSING_VALUE` also when a tag has no function, `INVALID_VALUE` or `UNKNOWN_FORMAT`
 */
export function formatRich<T>(
	nodes: readonly MessageNode[],
	values: RichValues<T>,
	formats: MessageFormats,
	count = 0,
): readonly (string | T)[] {
	const parts: (string | T)[] = [];
	let text = "";
	const add = (part: string | T) => {
		if (typeof part === "string") {
			text += part;
			return;
		}
		if (text !== "") parts.push(text);
		text = "";
		parts.push(part);
	};

	for (const node of nodes) {
		if (node.type === "select" || node.type === "plural") {
			const chosen = chooseCase(node, values, formats, count);
			for (const part of formatRich(
				chosen.nodes,
				values,
				formats,
				chosen.count,
			)) {
				add(part);
			}
		} else if (node.type === "tag") {
			const render = values[node.name];
			if (typeof render !== "function") {
				throw new IntlstackError("MISSING_VALUE", { detail: node.name });
			}
			add(render(formatRich(node.nodes, values, formats, count)));
		} else {
			add(formatLeaf(node, values, formats, count));
		}
	}
	if (text !== "") parts.push(text);
	return parts;
}
