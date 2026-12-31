/**
 * The texts of one locale, in groups as deep as the app likes.
 * When a nested path and a literal dotted key both match, the nested path wins.
 *
 * **Example** (A text on its own, and two in a group)
 *
 * ```ts
 * const en: Messages = { title: "Shop", cart: { empty: "Empty", items: "{n} items" } };
 * ```
 */
export type Messages = { readonly [key: string]: string | Messages };

/**
 * The same keys as other messages, with any texts. It is for the files of the other languages.
 *
 * **Details**
 *
 * With `satisfies`, a missing key, an extra one, and a text where a group should be are type errors.
 *
 * **Example** (French, checked against English)
 *
 * ```ts
 * const en = { title: "Shop", cart: { empty: "Empty" } };
 * const fr = { title: "Boutique", cart: { empty: "Vide" } } satisfies SameKeys<typeof en>;
 * ```
 *
 * @template Source - Messages whose keys are copied, usually those of the default locale
 */
export type SameKeys<Source> = {
	readonly [Key in keyof Source]: Source[Key] extends string
		? string
		: SameKeys<Source[Key]>;
};

/**
 * Whether TypeScript knows the keys of some messages.
 *
 * It does not when they were never loaded (`never`), or are only known when the app runs (`Messages`).
 *
 * **Example** (Known, never loaded, and only known later)
 *
 * ```ts
 * type Known = HasKnownKeys<{ title: string }>; // => true
 * type Never = HasKnownKeys<never>; // => false
 * type Later = HasKnownKeys<Messages>; // => false
 * ```
 */
type HasKnownKeys<Source> = [Source] extends [never]
	? false
	: string extends keyof Source
		? false
		: true;

/**
 * Every key that leads to a text. A group adds its name and a dot to the keys inside it.
 *
 * With `keyof`, an error lists the keys. Without it, the error prints all the messages.
 *
 * **Example** (A message, and one in a group)
 *
 * ```ts
 * type Keys = TextKeys<{ title: string; cart: { empty: string } }>;
 * // => "title" | "cart.empty"
 * ```
 */
type TextKeys<Source> = keyof {
	[
		Key in keyof Source & string as Source[Key] extends string
			? Key
			: `${Key}.${TextKeys<Source[Key]>}`
	]: never;
};

/**
 * The name of every group. A group inside another has the name of both, with a dot.
 *
 * **Example** (A group inside a group)
 *
 * ```ts
 * type Groups = GroupKeys<{ title: string; cart: { total: { label: string } } }>;
 * // => "cart" | "cart.total"
 * ```
 */
type GroupKeys<Source> = {
	[Key in keyof Source & string]: Source[Key] extends string
		? never
		: Key | `${Key}.${GroupKeys<Source[Key]>}`;
}[keyof Source & string];

/**
 * The keys an app can ask for: those that lead to a text, not to a group.
 *
 * **Details**
 *
 * It is any string when TypeScript does not know the messages, so an app that loads them later still compiles.
 *
 * **Example** (Two texts, one in a group)
 *
 * ```ts
 * type Key = MessageKey<{ title: string; cart: { empty: string } }>;
 * // => "title" | "cart.empty"
 *
 * type Unknown = MessageKey<Messages>;
 * // => string
 * ```
 *
 * @template Source - Messages of one locale
 */
export type MessageKey<Source> =
	HasKnownKeys<Source> extends true ? TextKeys<Source> : string;

/**
 * The groups an app can look in, for `namespace`.
 *
 * **Details**
 *
 * It is any string when TypeScript does not know the messages, like `MessageKey`.
 *
 * **Example** (A group inside a group)
 *
 * ```ts
 * type Group = MessageGroup<{ title: string; cart: { total: { label: string } } }>;
 * // => "cart" | "cart.total"
 * ```
 *
 * @template Source - Messages of one locale
 */
export type MessageGroup<Source> =
	HasKnownKeys<Source> extends true ? GroupKeys<Source> : string;

/**
 * Follows a path one group at a time: `cart.total` is `total` in what `cart` holds.
 *
 * **Example** (Two steps)
 *
 * ```ts
 * type Total = GroupAt<{ cart: { total: { label: string } } }, "cart.total">;
 * // => { label: string }
 * ```
 */
type GroupAt<Source, Path extends string, Prefix extends string = ""> = [
	Source,
] extends [never]
	? never
	: Path extends `${infer First}.${infer Rest}`
		? GroupAt<
				Source[`${Prefix}${First}` & keyof Source],
				Rest
			> extends infer Nested
			? [Nested] extends [never]
				? GroupAt<Source, Rest, `${Prefix}${First}.`>
				: Nested
			: never
		: `${Prefix}${Path}` extends keyof Source
			? Source[`${Prefix}${Path}`]
			: never;

/**
 * The messages inside a group, or all of them when no group is named.
 *
 * **Details**
 *
 * A group that does not exist gives `never`.
 *
 * **Example** (All of them, then one group)
 *
 * ```ts
 * type En = { title: string; cart: { total: { label: string } } };
 *
 * type All = MessagesIn<En, never>;
 * // => En
 *
 * type Total = MessagesIn<En, "cart.total">;
 * // => { label: string }
 * ```
 *
 * @template Source - Messages of one locale
 * @template Group - Name of the group, or `never` for none
 */
export type MessagesIn<Source, Group extends string> = [Group] extends [never]
	? Source
	: GroupAt<Source, Group>;
