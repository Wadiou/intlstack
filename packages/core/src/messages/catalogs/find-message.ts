import type { Messages } from "./catalogs.types.ts";

/**
 * Finds the text of a key in the messages of one locale.
 *
 * **Example** (A text in a group)
 *
 * ```ts
 * findMessage({ cart: { title: "Cart" } }, "cart.title"); // => "Cart"
 * findMessage({ cart: { title: "Cart" } }, "cart"); // => undefined
 * ```
 *
 * @internal
 * @param messages - Messages of the locale
 * @param key - Names of the groups and the text, with dots between them
 * @returns The text, or undefined when the key leads to nothing or to a group
 */
export function findMessage(
	messages: Messages,
	key: string,
): string | undefined {
	// Starts with all the messages.
	let found: Messages | string | undefined = messages;

	// Then goes one name deeper each time: "cart.title" => "cart", then "title"
	for (const part of key.split(".")) {
		// Also stops at a function, which a name such as "constructor" finds on every object.
		if (typeof found !== "object") return undefined;

		found = found[part];
	}

	// A group, such as "cart", is not a message.
	return typeof found === "string" ? found : undefined;
}
