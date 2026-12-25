import type { SelectPlural } from "../../formats/formats.types.ts";
import type { MessageCase, MessageNode } from "../parsing/parsing.types.ts";

/** What a message or a case says. */
type Nodes = readonly MessageNode[];

/**
 * Finds what the first known key says.
 *
 * @internal
 * @param cases - Cases of a plural or select
 * @param keys - Keys to look for, best first. `other` is always tried last
 * @returns The parts of that case
 */
export function chooseCase(
	cases: readonly MessageCase[],
	...keys: readonly string[]
): Nodes {
	for (const key of [...keys, "other"]) {
		const found = cases.find((option) => option.key === key);
		if (found) return found.nodes;
	}
	return [];
}

/**
 * Chooses the case of a plural.
 *
 * **Details**
 *
 * An exact case such as `=0` compares the number itself. The category, such as `one`, is that of the number
 * minus the offset, which is also what `#` shows.
 *
 * **Example** (Three people liked a photo, one of them named)
 *
 * ```ts
 * const [node] = parseMessage("{n, plural, offset:1 one {# more} other {# others}}");
 *
 * choosePlural(node, 3, selectPlural).count; // => 2
 * ```
 *
 * `=3` is tried first, then the category of 2, which is `other` in English.
 *
 * @internal
 * @param node - The plural
 * @param value - The number given for it
 * @param selectPlural - Gives the category of a number
 * @returns The parts of the case, and the number `#` shows in it
 */
export function choosePlural(
	node: Extract<MessageNode, { type: "plural" }>,
	value: number | bigint,
	selectPlural: SelectPlural,
): { readonly nodes: Nodes; readonly count: number } {
	const count = Number(value) - node.offset;
	const category = selectPlural(count, node.ordinal);
	return { nodes: chooseCase(node.cases, `=${value}`, category), count };
}
