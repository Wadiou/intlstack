import type { Reader } from "./reader.ts";

const spaces = /\s*/uy;
const digits = ["numeric", "2-digit"];
const month = [...digits, "short", "long", "narrow"];
// Index by run length minus one. Aliases share the same field for duplicate checks.
const fields = new Map<
	string,
	[keyof Intl.DateTimeFormatOptions, readonly string[]]
>([
	["y", ["year", ["numeric", "2-digit", "numeric", "numeric"]]],
	["M", ["month", month]],
	["L", ["month", month]],
	["d", ["day", digits]],
	["E", ["weekday", ["short", "short", "short", "long", "narrow"]]],
	["j", ["hour", digits]],
	["H", ["hour", digits]],
	["h", ["hour", digits]],
	["m", ["minute", digits]],
	["s", ["second", digits]],
	["z", ["timeZoneName", ["short", "short", "short", "long"]]],
]);

/**
 * Read one field run at a time, leaving the closing brace for the message reader.
 * @param reader - Position after the double colon
 * @returns Date or time options for the parsed message
 */
export function dateSkeleton(reader: Reader): Intl.DateTimeFormatOptions {
	const options: Intl.DateTimeFormatOptions = {};
	reader.take(spaces);
	do {
		const symbol = reader.peek();
		const [key, widths] =
			fields.get(symbol) ?? reader.fail(`invalid date field "${symbol}"`);
		if (key in options) reader.fail(`repeated ${key} field`);
		reader.next();
		let index = 0;
		while (reader.skip(symbol)) index += 1;
		const width = widths[index] ?? reader.fail(`invalid ${key} width`);
		Object.assign(options, { [key]: width });
		if (symbol === "H") options.hourCycle = "h23";
		if (symbol === "h") options.hourCycle = "h12";
		reader.take(spaces);
	} while (!reader.done() && !reader.sees("}"));

	return options;
}
