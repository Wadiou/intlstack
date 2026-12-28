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
	// Try the shortest group first so existing nested paths win over dotted keys.
	const own = (name: string) =>
		// oxlint-disable-next-line prefer-object-has-own -- Object.hasOwn requires ES2022 and core targets ES2020
		Object.prototype.hasOwnProperty.call(messages, name)
			? messages[name]
			: undefined;
	for (let dot = key.indexOf("."); dot >= 0; dot = key.indexOf(".", dot + 1)) {
		const group = own(key.slice(0, dot));
		if (group && typeof group === "object" && !Array.isArray(group)) {
			const text = findMessage(group, key.slice(dot + 1));
			if (text !== undefined) return text;
		}
	}

	const value = own(key);
	return typeof value === "string" ? value : undefined;
}
