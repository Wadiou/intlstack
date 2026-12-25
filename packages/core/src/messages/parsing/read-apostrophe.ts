import type { Reader } from "./reader.ts";

/**
 * Reads an apostrophe, and the quoted text it may start, by the rules of ICU.
 *
 * **Details**
 *
 * Two apostrophes in a row are one. Before `{` or `}`, and before `#` in a plural, an apostrophe starts text
 * that is not read as code, up to the next single one. Anywhere else it is an ordinary character, so `don't`
 * needs nothing special. Quoted text that is never closed runs to the end of the message.
 *
 * @internal
 * @param reader - Reader placed on the apostrophe
 * @param inPlural - Whether `#` has a meaning here
 * @returns The text to write
 */
export function readApostrophe(reader: Reader, inPlural: boolean): string {
	reader.expect("'");
	if (reader.skip("'")) return "'";
	const start = reader.peek();
	if (start !== "{" && start !== "}" && !(inPlural && start === "#")) {
		return "'";
	}

	let text = "";
	while (!reader.done()) {
		if (reader.skip("''")) text += "'";
		else if (reader.skip("'")) break;
		else text += reader.next();
	}
	return text;
}
