/** The texts of one locale, in groups as deep as the app likes: `{ cart: { title: "Cart" } }`. */
export type Messages = { readonly [key: string]: string | Messages };

/** Every key that leads to a text, with dots between groups. */
type TextKeys<M> = {
	[K in keyof M & string]: M[K] extends string ? K : `${K}.${TextKeys<M[K]>}`;
}[keyof M & string];

/** The keys of some messages, or any string when TypeScript does not know them. */
export type MessageKey<M> = [M] extends [never]
	? string
	: string extends keyof M
		? string
		: TextKeys<M>;

/** The names of all groups, with dots between them. */
type GroupKeys<M> = {
	[K in keyof M & string]: M[K] extends string
		? never
		: K | `${K}.${GroupKeys<M[K]>}`;
}[keyof M & string];

/** The groups of some messages, or any string when TypeScript does not know them. */
export type MessageGroup<M> = [M] extends [never]
	? string
	: string extends keyof M
		? string
		: GroupKeys<M>;

/** The messages inside a group, or all of them when no group is named. */
export type MessagesIn<M, Group extends string> = [Group] extends [never]
	? M
	: Group extends keyof M
		? M[Group]
		: Group extends `${infer First}.${infer Rest}`
			? First extends keyof M
				? MessagesIn<M[First], Rest>
				: never
			: never;
