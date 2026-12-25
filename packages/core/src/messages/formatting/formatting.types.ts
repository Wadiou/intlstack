import type {
	FormatDate,
	FormatNumber,
	SelectPlural,
} from "../../formats/formats.types.ts";

/** What a message can be given for one name. A date can also be a number of milliseconds. */
export type Value = string | number | bigint | boolean | Date;

/** The values of a message, by name: `{ name: "Sam", count: 3 }`. */
export type Values = Readonly<Record<string, Value>>;

/** How one locale writes what is in a message. */
export type MessageFormats = {
	readonly number: FormatNumber;
	readonly date: FormatDate;
	readonly time: FormatDate;
	readonly plural: SelectPlural;
};
