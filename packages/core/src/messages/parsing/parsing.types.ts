/**
 * One case of a plural or select, such as `one {# item}`.
 *
 * **Example** (The case `one {# item}`)
 *
 * ```ts
 * const one: MessageCase = {
 * 	key: "one",
 * 	nodes: [{ type: "count" }, { type: "text", value: " item" }],
 * };
 * ```
 */
export type MessageCase = {
	/** `one`, an exact number such as `=0`, or a value of a select. */
	readonly key: string;
	/** What the case says. */
	readonly nodes: readonly MessageNode[];
};

/**
 * One part of a parsed message.
 *
 * **Details**
 *
 * - `text` is written as it is, and `value` is the value with that name.
 * - `number`, `date` and `time` format a value, with a style when the message names one.
 * - `select` picks a case by a value, and `plural` by a number, minus its `offset`.
 * - `count` is the `#` of a plural.
 * - `tag` is `<name>…</name>`, which the app turns into something of its own.
 *
 * It is plain data, so a build step can produce it.
 *
 * **Example** (What `{price, number, money}` and `<b>Hi</b>` are)
 *
 * ```ts
 * const price: MessageNode = { type: "number", name: "price", style: "money" };
 * const bold: MessageNode = {
 * 	type: "tag",
 * 	name: "b",
 * 	nodes: [{ type: "text", value: "Hi" }],
 * };
 * ```
 */
export type MessageNode =
	| { readonly type: "text"; readonly value: string }
	| { readonly type: "value"; readonly name: string }
	| {
			readonly type: "number";
			readonly name: string;
			readonly style?: string | Intl.NumberFormatOptions;
	  }
	| {
			readonly type: "date" | "time";
			readonly name: string;
			readonly style?: string | Intl.DateTimeFormatOptions;
	  }
	| {
			readonly type: "select";
			readonly name: string;
			readonly cases: readonly MessageCase[];
	  }
	| {
			readonly type: "plural";
			readonly name: string;
			readonly ordinal: boolean;
			readonly offset: number;
			readonly cases: readonly MessageCase[];
	  }
	| {
			readonly type: "skeleton";
			readonly kind: "number" | "date" | "time";
			readonly name: string;
			readonly pattern: string;
	  }
	| { readonly type: "count" }
	| {
			readonly type: "tag";
			readonly name: string;
			readonly nodes: readonly MessageNode[];
	  };

/**
 * How a message is parsed.
 *
 * **Example** (The same message, with and without tags)
 *
 * ```ts
 * parseMessage("<br/>"); // => [{ type: "text", value: "<br/>" }]
 * parseMessage("<br/>", { tags: true }); // => [{ type: "tag", name: "br", nodes: [] }]
 * ```
 */
export type ParseOptions = {
	/** Keep the skeleton intact for a configured engine. */
	readonly rawSkeletons?: boolean;
	/** Whether `<b>…</b>` is a tag. It is plain text otherwise. */
	readonly tags?: boolean;
};
