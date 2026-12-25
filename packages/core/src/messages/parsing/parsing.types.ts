/** One case of a plural or select, such as `one {# item}`. */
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
 */
export type MessageNode =
	| { readonly type: "text"; readonly value: string }
	| { readonly type: "value"; readonly name: string }
	| {
			readonly type: "number" | "date" | "time";
			readonly name: string;
			readonly style?: string;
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
	| { readonly type: "count" }
	| {
			readonly type: "tag";
			readonly name: string;
			readonly nodes: readonly MessageNode[];
	  };

/** How a message is parsed. */
export type ParseOptions = {
	/** Whether `<b>…</b>` is a tag. It is plain text otherwise. */
	readonly tags?: boolean;
};
