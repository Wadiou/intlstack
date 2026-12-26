import type { Values } from "../formatting/formatting.types.ts";
import type { Translate } from "./translator.types.ts";

/** A translate function, whatever its keys are. */
type AnyTranslate = {
	(key: never, values?: Values): string;
	readonly has: (key: string) => boolean;
	readonly rich: Translate<never>["rich"];
};

/**
 * Makes a translate function look in one group, so its keys can be written without it.
 *
 * **Example** (The texts of a cart)
 *
 * ```ts
 * const inCart = translateIn(t, "cart");
 *
 * inCart("items", { n: 3 }); // the same as t("cart.items", { n: 3 })
 * ```
 *
 * @param translate - The function to start from
 * @param namespace - The group, such as `cart` or `cart.total`. Without one, the same function is given back
 * @returns The function for that group
 */
export function translateIn<Key extends string>(
	translate: AnyTranslate,
	namespace?: string,
): Translate<Key> {
	// The caller says what the keys are, because they depend on the group.
	const whole = translate as Translate<string> & Translate<Key>;

	if (namespace === undefined) return whole;

	// "items" => "cart.items"
	const pathOf = (key: string) => `${namespace}.${key}`;

	const inGroup: Pick<Translate<Key>, "has" | "rich"> = {
		has: (key): key is Key => whole.has(pathOf(key)),
		rich: (key, values) => whole.rich(pathOf(key), values),
	};

	// `t(…)`, which also has `t.has` and `t.rich`.
	return Object.assign(
		(...[key, values]: Parameters<Translate<Key>>) =>
			whole(pathOf(key), values),
		inGroup,
	);
}
