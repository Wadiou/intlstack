import type { Reader } from "./reader.ts";

const spaces = /\s*/uy;
const tokens = new Map<string, Intl.NumberFormatOptions>([
	["percent", { style: "percent" }],
	["%", { style: "percent" }],
	["precision-integer", { maximumFractionDigits: 0 }],
	["group-off", { useGrouping: false }],
	["sign-always", { signDisplay: "always" }],
	["compact-short", { notation: "compact", compactDisplay: "short" }],
	["compact-long", { notation: "compact", compactDisplay: "long" }],
]);

/**
 * Read a single stem. Fraction precision uses required zeros followed by optional digits.
 * @param reader - Position of the next number token
 * @returns Options set by this token
 */
function numberToken(reader: Reader): Intl.NumberFormatOptions {
	if (reader.skip("currency/")) {
		const currency =
			reader.take(/[a-z]{3}/iuy) || reader.fail("expected a currency code");
		return { style: "currency", currency };
	}

	if (reader.skip(".")) {
		const minimumFractionDigits = reader.take(/0*/uy).length;
		const maximumFractionDigits =
			minimumFractionDigits + reader.take(/#*/uy).length;
		if (!maximumFractionDigits || maximumFractionDigits > 100)
			reader.fail("invalid fraction precision");
		return { minimumFractionDigits, maximumFractionDigits };
	}

	const stem = reader.take(/[^\s{}]+/uy);
	return tokens.get(stem) ?? reader.fail(`invalid number token "${stem}"`);
}

/**
 * Read space-separated tokens until the argument's closing brace.
 * @param reader - Position after the double colon
 * @returns Number options for the parsed message
 */
export function numberSkeleton(reader: Reader): Intl.NumberFormatOptions {
	const options: Intl.NumberFormatOptions = {};
	reader.take(spaces);
	do {
		const token = numberToken(reader);
		// Two tokens setting the same option conflict regardless of their order.
		if (Object.keys(token).some((key) => key in options))
			reader.fail("conflicting number tokens");
		Object.assign(options, token);
		if (!reader.take(spaces)) break;
	} while (!reader.done() && !reader.sees("}"));

	return options;
}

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
