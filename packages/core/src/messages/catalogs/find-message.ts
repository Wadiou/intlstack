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
	let found: Messages | string | undefined = messages;
	for (const part of key.split(".")) {
		// Also stops at a function, which a name such as "constructor" finds on every object.
		if (typeof found !== "object") return undefined;
		found = found[part];
	}
	return typeof found === "string" ? found : undefined;
}
