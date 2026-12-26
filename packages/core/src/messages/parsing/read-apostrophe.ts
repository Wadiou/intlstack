import type { Reader } from "./reader.ts";

/**
 * Reads an apostrophe, and the quoted text it may start, by the rules of ICU.
 *
 * **Details**
 *
 * Two apostrophes in a row are one. Before a character that means something here, such as `{`, an apostrophe
 * starts text that is not read as code, up to the next single one. Anywhere else it is an ordinary character,
 * so `don't` needs nothing special. Quoted text that is never closed runs to the end of the message.
 *
 * **Example** (Quoted text, and the end of `don't`)
 *
 * ```ts
 * readApostrophe(createReader("'{name}'"), "{}"); // => "{name}"
 * readApostrophe(createReader("'t"), "{}"); // => "'"
 * ```
 *
 * @internal
 * @param reader - Reader placed on the apostrophe
 * @param syntax - The characters that mean something here, such as `{}`
 * @returns The text to write
 */
export function readApostrophe(reader: Reader, syntax: string): string {
	reader.expect("'");

	// "''" is one apostrophe.
	if (reader.skip("'")) return "'";

	// Before an ordinary character, such as in "don't", it is only an apostrophe.
	const start = reader.peek();
	if (start === "" || !syntax.includes(start)) return "'";

	// Before a "{", it starts plain text, up to the next apostrophe: "'{name}'" => "{name}"
	let text = "";

	while (!reader.done()) {
		if (reader.skip("''")) text += "'";
		else if (reader.skip("'")) break;
		else text += reader.next();
	}

	return text;
}
