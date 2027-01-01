import type {
	MessageGroup,
	MessageKey,
	MessagesIn,
} from "../catalogs/messages.types.ts";
import type { Values } from "../formatting/formatting.types.ts";
import type { Translate } from "./translator.types.ts";

/** Strip the group from known keys and leave dynamic lookups open. */
type RelativeKey<Key extends string, Group extends string> = string extends
	| Key
	| Group
	? string
	: Key extends `${Group}.${infer Local}`
		? Local
		: never;

/** A translate function, whatever its keys are. */
type AnyTranslate = {
	(key: never, values?: Values): string;
	readonly has: (key: string) => boolean;
	readonly raw: (key: never) => string;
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
export function translateIn<Key extends string, Source>(
	translate: Translate<Key, Source>,
	namespace?: undefined,
): Translate<Key, Source>;
export function translateIn<
	Key extends string,
	Source,
	const Group extends MessageGroup<Source>,
>(
	translate: Translate<Key, Source>,
	namespace: Group,
): Translate<MessageKey<MessagesIn<Source, Group>>, MessagesIn<Source, Group>>;
// A translator passed as Translate<Keys> has no source tree to look up.
export function translateIn<Key extends string, const Group extends string>(
	translate: Translate<Key>,
	namespace: Group,
): Translate<RelativeKey<Key, Group>>;
// Adapters can supply their own keys for groups registered outside this catalog.
export function translateIn<Key extends string>(
	translate: AnyTranslate,
	namespace?: string,
): Translate<Key>;
export function translateIn(
	translate: AnyTranslate,
	namespace?: string,
): Translate<string> {
	// The wrapper qualifies each key before passing it to the original translator.
	const whole = translate as Translate<string>;

	if (namespace === undefined) return whole;

	// "items" => "cart.items"
	const pathOf = (key: string) => `${namespace}.${key}`;

	const inGroup: Pick<Translate<string>, "has" | "rich" | "raw"> = {
		raw: (key) => whole.raw(pathOf(key)),
		has: (key): key is string => whole.has(pathOf(key)),
		rich: (key, values) => whole.rich(pathOf(key), values),
	};

	// `t(…)`, which also has `t.has` and `t.rich`.
	return Object.assign(
		(...[key, values]: Parameters<Translate<string>>) =>
			whole(pathOf(key), values),
		inGroup,
	);
}
