import type { MessageNode, ParseOptions } from "./parsing.types.ts";
import { readApostrophe } from "./read-apostrophe.ts";
import { readCases, readName, readOffset } from "./read-cases.ts";
import { createReader, type Reader } from "./reader.ts";
import { numberSkeleton, dateSkeleton } from "./skeleton.ts";

/** Real messages nest two or three levels. A limit stops a broken one from overflowing the stack. */
const maxDepth = 20;
const spaces = /\s*/uy;
/** A tag starts with a letter, so `1 < 2` is plain text. */
const tagStart = /<(?=[a-z])/iuy;
const tagName = /[a-z][\w.-]*/iuy;
const style = /[^{}]*/uy;

/**
 * Reads the style after a number, date or time.
 *
 * @param reader - Reader placed after the type
 * @returns The name of the style, or undefined when there is none
 */
function readStyle(reader: Reader): string | undefined {
	// "{price, number}" has no style.
	if (!reader.skip(",")) return undefined;

	// "{price, number, money}" has "money".
	reader.take(spaces);
	return reader.take(style).trim() || reader.fail("expected a style");
}

/** Where a part of a message is, which decides what its characters mean. */
type Place = {
	/** How many cases and tags surround it. */
	readonly depth: number;
	/** What surrounds it most closely. */
	readonly inside: "message" | "case" | "tag";
	/** Whether `#` is the count of a plural. */
	readonly inPlural: boolean;
	/** Whether `<b>` is a tag. */
	readonly tags: boolean;
};

/**
 * Reads what is inside `{…}`.
 *
 * @param reader - Reader placed after the opening brace
 * @param place - Where the brace is
 * @returns The part of the message it describes
 */
function readArgument(reader: Reader, place: Place): MessageNode {
	// The name: "count" in "{count, plural, …}"
	reader.take(spaces);
	const name = readName(reader);
	reader.take(spaces);

	// Nothing else: "{count}"
	if (reader.peek() === "}") return { type: "value", name };

	// The type: "plural" in "{count, plural, …}"
	reader.expect(",");
	reader.take(spaces);
	const type = readName(reader);
	reader.take(spaces);

	// Reads the message inside a case, which is one level deeper.
	const readCase = (inPlural: boolean) => () =>
		readNodes(reader, {
			depth: place.depth + 1,
			inside: "case",
			inPlural,
			tags: place.tags,
		});

	switch (type) {
		// "{price, number}", or "{day, date, long}"
		case "number":
		case "date":
		case "time": {
			const found = readStyle(reader);
			if (found?.startsWith("::")) {
				const skeleton = found.slice(2);
				return type === "number"
					? { type, name, style: numberSkeleton(skeleton) }
					: { type, name, style: dateSkeleton(skeleton) };
			}

			return found === undefined
				? { type, name }
				: { type, name, style: found };
		}

		// "{who, select, me {You} other {They}}"
		case "select": {
			reader.expect(",");

			return { type, name, cases: readCases(reader, false, readCase(false)) };
		}

		// "{n, plural, offset:1 one {# item} other {# items}}"
		case "plural":
		case "selectordinal": {
			reader.expect(",");

			const offset = readOffset(reader);

			return {
				type: "plural",
				name,
				ordinal: type === "selectordinal",
				offset,
				cases: readCases(reader, true, readCase(true)),
			};
		}

		// "{n, plurl, …}"
		default: {
			return reader.fail(`unknown type "${type}"`);
		}
	}
}

/**
 * Reads a tag and what is inside it.
 *
 * @param reader - Reader placed after the `<`
 * @param place - Where the tag is
 * @returns The tag. A self-closing one, such as `<br/>`, has nothing inside
 */
function readTag(reader: Reader, place: Place): MessageNode {
	// "b" in "<b>"
	const name = reader.take(tagName);
	reader.take(spaces);

	// "<br/>" has nothing inside.
	if (reader.skip("/>")) return { type: "tag", name, nodes: [] };

	// What is between "<b>" and "</b>".
	reader.expect(">");
	const nodes = readNodes(reader, {
		...place,
		depth: place.depth + 1,
		inside: "tag",
	});

	// The closing tag, which must have the same name.
	if (!reader.skip(`</${name}`)) reader.fail(`expected "</${name}>"`);
	reader.take(spaces);
	reader.expect(">");

	return { type: "tag", name, nodes };
}

/**
 * Reads the parts of a message, or of what is inside one case or tag.
 *
 * @param reader - Reader placed on the first part
 * @param place - Where the parts are
 * @returns The parts, in order
 */
function readNodes(reader: Reader, place: Place): readonly MessageNode[] {
	const { depth, inside, inPlural, tags } = place;

	if (depth > maxDepth) reader.fail("too deep");

	// The characters that mean something here. An apostrophe before one makes it plain text.
	const syntax = `{}${inPlural ? "#" : ""}${tags ? "<>" : ""}`;

	const nodes: MessageNode[] = [];

	// The plain characters since the last part.
	let text = "";

	// Adds a part, after the text before it: "Hi {name}" => "Hi ", then the value
	const add = (node: MessageNode) => {
		if (text !== "") nodes.push({ type: "text", value: text });
		text = "";

		nodes.push(node);
	};

	// The end of the message, the "}" of a case, or the "</" of a tag.
	const atEnd = () =>
		reader.done() ||
		(inside !== "message" && reader.sees("}")) ||
		(inside === "tag" && reader.sees("</"));

	while (!atEnd()) {
		if (reader.sees("'")) {
			// "'{name}'", which is plain text.
			text += readApostrophe(reader, syntax);
		} else if (reader.skip("{")) {
			// "{name}"
			add(readArgument(reader, place));
			reader.expect("}");
		} else if (inPlural && reader.skip("#")) {
			// "#"
			add({ type: "count" });
		} else if (tags && reader.take(tagStart) !== "") {
			// "<b>…</b>"
			add(readTag(reader, place));
		} else if (tags && reader.sees("</")) {
			// "</b>" without a "<b>" before it.
			reader.fail("unexpected closing tag");
		} else {
			// Any other character.
			text += reader.next();
		}
	}

	// The text after the last part.
	if (text !== "") nodes.push({ type: "text", value: text });

	return nodes;
}

/**
 * Parses an ICU message.
 *
 * **Details**
 *
 * It reads values, `number`, `date`, `time`, `plural`, `selectordinal` and `select`. Tags such as `<b>` are plain
 * text, unless they are asked for. A `#` counts only directly inside a plural, not in a select within it, as in
 * ICU.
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
 * @param options - Whether to read tags
 * @returns Its parts, in order
 * @throws `INVALID_MESSAGE`, with what was expected and the position
 */
export function parseMessage(
	message: string,
	options: ParseOptions = {},
): readonly MessageNode[] {
	return readNodes(createReader(message), {
		depth: 0,
		inside: "message",
		inPlural: false,
		tags: options.tags ?? false,
	});
}
