import { IntlstackError } from "../../core/errors/intlstack-error.ts";

/** A position in a message that only moves forward. */
export type Reader = {
	/** Whether the whole message was read. */
	readonly done: () => boolean;
	/** The next character, which stays unread. Empty at the end. */
	readonly peek: () => string;
	/** Whether this text comes next. It stays unread. */
	readonly sees: (text: string) => boolean;
	/** Reads one character. */
	readonly next: () => string;
	/** Reads this text if it comes next, and tells whether it did. */
	readonly skip: (character: string) => boolean;
	/** Reads what a sticky pattern matches here. Empty when it does not match. */
	readonly take: (pattern: RegExp) => string;
	/** Reads this text, or fails when something else comes next. */
	readonly expect: (character: string) => void;
	/** Throws `INVALID_MESSAGE` with the reason and the position. */
	readonly fail: (reason: string) => never;
};

/**
 * Creates a reader at the start of a message.
 *
 * @internal
 * @param message - Text of the message
 * @returns The reader
 */
export function createReader(message: string): Reader {
	let position = 0;

	const fail = (reason: string): never => {
		throw new IntlstackError("INVALID_MESSAGE", {
			detail: `${reason} at ${position}`,
		});
	};
	const skip = (character: string): boolean => {
		const found = message.startsWith(character, position);
		if (found) position += character.length;
		return found;
	};

	return {
		done: () => position >= message.length,
		peek: () => message.charAt(position),
		sees: (text) => message.startsWith(text, position),
		next: () => {
			position += 1;
			return message.charAt(position - 1);
		},
		skip,
		take: (pattern) => {
			pattern.lastIndex = position;
			const [found = ""] = pattern.exec(message) ?? [];
			position += found.length;
			return found;
		},
		expect: (character) => {
			if (!skip(character)) fail(`expected "${character}"`);
		},
		fail,
	};
}
