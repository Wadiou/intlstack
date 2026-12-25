import type {
	FormatDate,
	FormatNumber,
	SelectPlural,
} from "../../formats/formats.types.ts";

/** What a message can be given for one name. A date can also be a number of milliseconds. */
export type Value = string | number | bigint | boolean | Date;

/** The values of a message, by name: `{ name: "Sam", count: 3 }`. */
export type Values = Readonly<Record<string, Value>>;

/**
 * Makes what the app wants from a tag, such as an element of its framework.
 *
 * `children` is what is inside the tag: texts, and what the functions of inner tags made.
 */
export type RenderTag<T> = (children: readonly (string | T)[]) => T;

/** The values of a rich message: ordinary ones, and a function for each tag. */
export type RichValues<T> = Readonly<Record<string, Value | RenderTag<T>>>;

/** How one locale writes what is in a message. */
export type MessageFormats = {
	readonly number: FormatNumber;
	readonly date: FormatDate;
	readonly time: FormatDate;
	readonly plural: SelectPlural;
};
