import type { MessageCase, MessageNode } from "./parsing.types.ts";
import type { Reader } from "./reader.ts";

// Each pattern is sticky (`y`), so it only matches at the position of the reader.
const spaces = /\s*/uy;
const offset = /offset\s*:\s*/uy;
const digits = /\d+/uy;
/** A category counts only when a space or brace follows, so `one_` is not read as `one`. */
const pluralKey =
	/[=]-?\d+(?:\.\d+)?|(?:zero|one|two|few|many|other)(?![^\s{])/uy;
/** Everything up to a space or ASCII punctuation, except `_`. `\p{…}` may not work on Hermes. */
const name = /[^\s!-/:-@[-^`{-~]+/uy;

/**
 * Reads the name of a value, type or case.
 *
 * **Example** (The start of `{count, plural, …}`)
 *
 * ```ts
 * readName(createReader("count, plural")); // => "count"
 * readName(createReader(", plural")); // throws INVALID_MESSAGE
 * ```
 *
 * @internal
 * @param reader - Reader placed on the name
 * @returns The name, never empty
 * @throws `INVALID_MESSAGE` when no name comes next
 */
export function readName(reader: Reader): string {
	return reader.take(name) || reader.fail("expected a name");
}

/**
 * Reads the `offset:1` at the start of a plural.
 *
 * **Example** (With and without an offset)
 *
 * ```ts
 * readOffset(createReader(" offset:1 one {…}")); // => 1
 * readOffset(createReader(" one {…}")); // => 0
 * ```
 *
 * @internal
 * @param reader - Reader placed after the comma of the plural
 * @returns The offset, or 0 when there is none
 * @throws `INVALID_MESSAGE` when the offset is not a whole number
 */
export function readOffset(reader: Reader): number {
	reader.take(spaces);

	// Most plurals have no offset.
	if (reader.take(offset) === "") return 0;

	// "offset:1" => 1
	const value = Number(reader.take(digits) || reader.fail("expected a number"));
	return Number.isSafeInteger(value) ? value : reader.fail("offset too large");
}

/**
 * Reads the key of a plural case, and refuses one that ICU does not have.
 *
 * @param reader - Reader placed on the key
 * @returns An exact number such as `=0`, or a category such as `one`
 */
function readPluralKey(reader: Reader): string {
	return (
		reader.take(pluralKey) ||
		reader.fail(`unknown plural case "${readName(reader)}"`)
	);
}

/**
 * Reads the cases of a plural or select, up to the brace that closes it.
 *
 * **Example** (The cases of a select, with nothing but text inside)
 *
 * ```ts
 * const reader = createReader("me {You} other {They}}");
 * const readText = () =>
 * 	[{ type: "text", value: reader.take(/[^}]+/uy) }] as const;
 *
 * readCases(reader, false, readText);
 * // => [
 * // 	{ key: "me", nodes: [{ type: "text", value: "You" }] },
 * // 	{ key: "other", nodes: [{ type: "text", value: "They" }] },
 * // ]
 * ```
 *
 * @internal
 * @param reader - Reader placed before the first case
 * @param inPlural - Whether the keys are plural ones
 * @param readNodes - Reads the message inside one case
 * @returns The cases, in the order they are written
 * @throws `INVALID_MESSAGE` when a case is repeated or `other` is missing
 */
export function readCases(
	reader: Reader,
	inPlural: boolean,
	readNodes: () => readonly MessageNode[],
): readonly MessageCase[] {
	const cases: MessageCase[] = [];
	reader.take(spaces);

	// One case each time, such as "one {# item}", up to the "}" that closes the plural.
	while (!reader.done() && reader.peek() !== "}") {
		// "one" or "=0" in a plural, and any name in a select.
		const key = inPlural ? readPluralKey(reader) : readName(reader);

		if (cases.some((known) => known.key === key)) {
			reader.fail(`repeated case "${key}"`);
		}

		// Its message, between braces: "{# item}"
		reader.take(spaces);
		reader.expect("{");
		cases.push({ key, nodes: readNodes() });
		reader.expect("}");

		// The spaces before the next case.
		reader.take(spaces);
	}

	// ICU requires "other", for the values without their own case.
	if (!cases.some(({ key }) => key === "other")) {
		reader.fail("missing the other case");
	}

	return cases;
}
