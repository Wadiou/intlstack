import type { MessageNode } from "./parsing.types.ts";
import { readApostrophe } from "./read-apostrophe.ts";
import { readCases, readName, readOffset } from "./read-cases.ts";
import { createReader, type Reader } from "./reader.ts";

/** Real messages nest two or three levels. A limit stops a broken one from overflowing the stack. */
const maxDepth = 20;
const spaces = /\s*/uy;
const style = /[^{}]*/uy;

/**
 * Reads the style after a number, date or time.
 *
 * @param reader - Reader placed after the type
 * @returns The name of the style, or undefined when there is none
 */
function readStyle(reader: Reader): string | undefined {
	if (!reader.skip(",")) return undefined;
	reader.take(spaces);
	return reader.take(style).trim() || reader.fail("expected a style");
}

/**
 * Reads what is inside `{…}`.
 *
 * @param reader - Reader placed after the opening brace
 * @param depth - How many cases surround it
 * @returns The part of the message it describes
 */
function readArgument(reader: Reader, depth: number): MessageNode {
	reader.take(spaces);
	const name = readName(reader);
	reader.take(spaces);
	if (reader.peek() === "}") return { type: "value", name };
	reader.expect(",");
	reader.take(spaces);
	const type = readName(reader);
	reader.take(spaces);

	switch (type) {
		case "number":
		case "date":
		case "time": {
			const found = readStyle(reader);
			return found === undefined
				? { type, name }
				: { type, name, style: found };
		}
		case "select": {
			reader.expect(",");
			const cases = readCases(reader, false, () =>
				readNodes(reader, false, depth + 1),
			);
			return { type, name, cases };
		}
		case "plural":
		case "selectordinal": {
			reader.expect(",");
			const offset = readOffset(reader);
			const cases = readCases(reader, true, () =>
				readNodes(reader, true, depth + 1),
			);
			return {
				type: "plural",
				name,
				ordinal: type === "selectordinal",
				offset,
				cases,
			};
		}
		default: {
			return reader.fail(`unknown type "${type}"`);
		}
	}
}

/**
 * Reads the parts of a message, or of one case.
 *
 * @param reader - Reader placed on the first part
 * @param inPlural - Whether `#` is the count of a plural
 * @param depth - How many cases surround it, 0 for the message itself
 * @returns The parts, in order
 */
function readNodes(
	reader: Reader,
	inPlural: boolean,
	depth: number,
): readonly MessageNode[] {
	if (depth > maxDepth) reader.fail("too deep");
	const nodes: MessageNode[] = [];
	let text = "";
	const add = (node: MessageNode) => {
		if (text !== "") nodes.push({ type: "text", value: text });
		text = "";
		nodes.push(node);
	};

	const atEnd = () => reader.done() || (depth > 0 && reader.peek() === "}");
	while (!atEnd()) {
		if (reader.peek() === "'") {
			text += readApostrophe(reader, inPlural);
		} else if (reader.skip("{")) {
			add(readArgument(reader, depth));
			reader.expect("}");
		} else if (inPlural && reader.skip("#")) {
			add({ type: "count" });
		} else {
			text += reader.next();
		}
	}
	if (text !== "") nodes.push({ type: "text", value: text });
	return nodes;
}

/**
 * Parses an ICU message.
 *
 * **Details**
 *
 * It reads values, `number`, `date`, `time`, `plural`, `selectordinal` and `select`. Tags such as `<b>` stay
 * plain text. A `#` counts only directly inside a plural, not in a select within it, as in ICU.
 *
 * **Example** (A greeting)
 *
 * ```ts
 * parseMessage("Hi {name}");
 * // => [{ type: "text", value: "Hi " }, { type: "value", name: "name" }]
 * ```
 *
 * @internal
 * @param message - Text of the message
 * @returns Its parts, in order
 * @throws `INVALID_MESSAGE`, with what was expected and the position
 */
export function parseMessage(message: string): readonly MessageNode[] {
	return readNodes(createReader(message), false, 0);
}
