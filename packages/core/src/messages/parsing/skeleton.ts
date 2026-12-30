import type { Reader } from "./reader.ts";

const digits = ["numeric", "2-digit"];
const month = [...digits, "short", "long", "narrow"];
const names = ["short", "short", "short", "long", "narrow"];
const weekday = [...names, "short"];
const localWeekday = [undefined, undefined, ...weekday.slice(2)];
const flexible = [...digits, ...digits, ...digits];
const cycles = new Map<string, Intl.DateTimeFormatOptions["hourCycle"]>([
	["H", "h23"],
	["h", "h12"],
	["k", "h24"],
	["K", "h11"],
	["J", "h23"],
]);
// Index by run length minus one. Aliases share a key for duplicate checks.
const fields = new Map<
	string,
	[
		keyof Intl.DateTimeFormatOptions,
		readonly (string | number | boolean | undefined)[],
	]
>([
	["G", ["era", names]],
	["y", ["year", digits]],
	["M", ["month", month]],
	["L", ["month", month]],
	["d", ["day", digits]],
	["E", ["weekday", weekday]],
	["e", ["weekday", localWeekday]],
	["c", ["weekday", localWeekday]],
	["a", ["hour12", [true, true, true, true, true]]],
	["b", ["dayPeriod", names]],
	["B", ["dayPeriod", names]],
	["j", ["hour", flexible]],
	["J", ["hour", flexible]],
	["H", ["hour", digits]],
	["h", ["hour", digits]],
	["K", ["hour", digits]],
	["k", ["hour", digits]],
	["m", ["minute", digits]],
	["s", ["second", digits]],
	["S", ["fractionalSecondDigits", [1, 2, 3]]],
	["z", ["timeZoneName", names.slice(0, 4)]],
	["O", ["timeZoneName", ["shortOffset", undefined, undefined, "longOffset"]]],
	[
		"v",
		["timeZoneName", ["shortGeneric", undefined, undefined, "longGeneric"]],
	],
]);

/**
 * Translate a pattern into fields. Intl supplies the punctuation and field order.
 * @param reader - Position after the double colon
 * @returns Date or time options for the parsed message
 */
export function dateSkeleton(reader: Reader): Intl.DateTimeFormatOptions {
	const options: Intl.DateTimeFormatOptions = {};
	while (!reader.done() && !reader.sees("}")) {
		if (reader.take(/[\s.,:/-]+/uy)) continue;
		// A pair of apostrophes is an escaped apostrophe, even inside a literal.
		if (reader.take(/'(?:[^'{}]|'')*'/uy)) continue;
		const symbol = reader.next();
		const [key, widths] =
			fields.get(symbol) ?? reader.fail(`invalid date field "${symbol}"`);
		if (key in options) reader.fail(`repeated ${key} field`);
		let index = 0;
		while (reader.skip(symbol)) index += 1;
		if (symbol === "y" && index > 1) index = 0;
		const width = widths[index] ?? reader.fail(`invalid ${key} width`);
		Object.assign(options, { [key]: width });
		// Leave j to the runtime so locale extensions such as u-hc-h11 are respected.
		const cycle = cycles.get(symbol);
		if (cycle) options.hourCycle = cycle;
	}

	if (!Object.keys(options).length) reader.fail("empty date skeleton");
	if (options.hour12 && options.hourCycle?.startsWith("h2"))
		reader.fail("conflicting hours");
	return options;
}
