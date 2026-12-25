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
