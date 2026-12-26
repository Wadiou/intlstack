import type { MessageCase, MessageNode } from "../parsing/parsing.types.ts";
import type { MessageFormats } from "./formatting.types.ts";
import { readNumber, readValue } from "./read-value.ts";

/** What a message or a case says. */
type Nodes = readonly MessageNode[];

/** A part of a message that says one of several things. */
type Branch = Extract<MessageNode, { type: "select" | "plural" }>;

/** What a branch says for some values, and the number `#` shows in it. */
type Chosen = { readonly nodes: Nodes; readonly count: number };

/**
 * Finds what the first known key says.
 *
 * @param cases - Cases of a plural or select
 * @param keys - Keys to look for, best first. `other` is always tried last
 * @returns The parts of that case
 */
function findCase(
	cases: readonly MessageCase[],
	...keys: readonly string[]
): Nodes {
	// Such as "=3", then "few", then "other".
	for (const key of [...keys, "other"]) {
		const found = cases.find((option) => option.key === key);
		if (found) return found.nodes;
	}

	// Not reached: a parsed message always has "other".
	return [];
}

/**
 * Chooses what a plural or select says.
 *
 * **Details**
 *
 * An exact case such as `=0` compares the number itself. The category, such as `one`, is that of the number
 * minus the offset, which is also what `#` shows. A select leaves `#` as it is around it.
 *
 * With `{n, plural, offset:1 ...}` and 3, `=3` is tried first, then the category of 2, which is `other` in English.
 *
 * **Example** (A select with a case for the reader)
 *
 * ```ts
 * const node = {
 * 	type: "select",
 * 	name: "who",
 * 	cases: [
 * 		{ key: "me", nodes: [{ type: "text", value: "You" }] },
 * 		{ key: "other", nodes: [{ type: "text", value: "They" }] },
 * 	],
 * } as const;
 * const formats = {
 * 	...localeFormats({}, "en")(undefined),
 * 	plural: createPluralSelect("en"),
 * };
 *
 * chooseCase(node, { who: "me" }, formats, 0);
 * // => { nodes: [{ type: "text", value: "You" }], count: 0 }
 * ```
 *
 * @internal
 * @param node - The plural or select
 * @param values - Values given for the message
 * @param formats - Gives the category of a number
 * @param count - What `#` shows around it
 * @returns The parts of the case, and what `#` shows in it
 * @throws `MISSING_VALUE`, or `INVALID_VALUE` when a plural gets no number
 */
export function chooseCase(
	node: Branch,
	values: Readonly<Record<string, unknown>>,
	formats: MessageFormats,
	count: number,
): Chosen {
	// { who: "me" } => the case "me"
	if (node.type === "select") {
		const key = String(readValue(values, node.name));
		return { nodes: findCase(node.cases, key), count };
	}

	// 3, for "{n, plural, offset:1 …}" with { n: 3 }
	const value = readNumber(values, node.name);

	// 2, which is 3 minus the offset. "#" shows it.
	const shown = Number(value) - node.offset;

	// "other", which is the category of 2 in English.
	const category = formats.plural(shown, node.ordinal);

	// The exact case "=3" comes before the category.
	return { nodes: findCase(node.cases, `=${value}`, category), count: shown };
}
