import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import type { MessageNode } from "../parsing/parsing.types.ts";
import type { MessageFormats } from "./formatting.types.ts";
import { readNumber, readValue } from "./read-value.ts";

/** What a message or a case says. */
type Nodes = readonly MessageNode[];

/** A part of a message that says one of several things. */
type Branch = Extract<MessageNode, { type: "select" | "plural" }>;

/** What a branch says for some values, and the number `#` shows in it. */
type Chosen = { readonly nodes: Nodes; readonly count: number | bigint };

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
 * @throws `MISSING_VALUE`, or `INVALID_VALUE` for nonnumeric values or bigint categories outside the safe integer range
 */
export function chooseCase(
	node: Branch,
	values: Readonly<Record<string, unknown>>,
	formats: MessageFormats,
	count: number | bigint,
): Chosen {
	const find = (name: string) =>
		node.cases.find(({ key }) => key === name)?.nodes;
	const other = () => find("other") ?? [];
	if (node.type === "select") {
		const key = String(readValue(values, node.name));
		return { nodes: find(key) ?? other(), count };
	}

	const value = readNumber(values, node.name);
	const shown =
		typeof value === "bigint"
			? value - BigInt(node.offset)
			: value - node.offset;
	const exact = find(`=${value}`);
	if (exact) return { nodes: exact, count: shown };

	// Intl.PluralRules only accepts numbers. Never select a category from rounded digits.
	const number = Number(shown);
	if (typeof shown === "bigint" && !Number.isSafeInteger(number)) {
		if (node.cases.some(({ key }) => key !== "other" && key[0] !== "=")) {
			throw new IntlstackError("INVALID_VALUE", { detail: node.name });
		}

		return { nodes: other(), count: shown };
	}

	return {
		nodes: find(formats.plural(number, node.ordinal)) ?? other(),
		count: shown,
	};
}
