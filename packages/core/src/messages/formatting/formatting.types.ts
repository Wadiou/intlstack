import type {
	FormatDate,
	FormatNumber,
	SelectPlural,
} from "../../formats/formats.types.ts";

/**
 * What a message can be given for one name. A date can also be a number of milliseconds.
 *
 * **Example** (A count and a day)
 *
 * ```ts
 * const count: Value = 3;
 * const day: Value = new Date("2026-01-05");
 * ```
 */
export type Value = string | number | bigint | boolean | Date;

/**
 * The values of a message, by name: `{ name: "Sam", count: 3 }`.
 *
 * **Example** (For `{name} has {count, number} items`)
 *
 * ```ts
 * const values: Values = { name: "Sam", count: 3 };
 * ```
 */
export type Values = Readonly<Record<string, Value>>;

/**
 * Makes what the app wants from a tag, such as an element of its framework.
 *
 * `children` is what is inside the tag: texts, and what the functions of inner tags made.
 *
 * **Example** (A tag that becomes HTML)
 *
 * ```ts
 * const bold: RenderTag<string> = (children) => `<b>${children.join("")}</b>`;
 *
 * bold(["this"]); // => "<b>this</b>"
 * ```
 */
export type RenderTag<T> = (children: readonly (string | T)[]) => T;

/**
 * The values of a rich message: ordinary ones, and a function for each tag.
 *
 * **Example** (For `Hi {name}, <b>welcome</b>`)
 *
 * ```ts
 * const values: RichValues<string> = {
 * 	name: "Sam",
 * 	b: (children) => `<b>${children.join("")}</b>`,
 * };
 * ```
 */
export type RichValues<T> = Readonly<Record<string, Value | RenderTag<T>>>;

/**
 * How one locale writes what is in a message.
 *
 * **Example** (Those of English)
 *
 * ```ts
 * const formats: MessageFormats = {
 * 	number: createNumberFormat("en"),
 * 	date: createDateFormat("en"),
 * 	time: createTimeFormat("en"),
 * 	plural: createPluralSelect("en"),
 * };
 * ```
 */
export type MessageFormats = {
	readonly skeleton?:
		| ((
				kind: "number" | "date" | "time",
				pattern: string,
				value: number | bigint,
		  ) => string)
		| undefined;
	readonly number: (...args: Parameters<FormatNumber>) => string;
	readonly date: (...args: Parameters<FormatDate>) => string;
	readonly time: (...args: Parameters<FormatDate>) => string;
	readonly plural: SelectPlural;
};
