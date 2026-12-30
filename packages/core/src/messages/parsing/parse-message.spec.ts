import { describe, expect, it } from "vitest";

import { parseMessage } from "./parse-message.ts";

const text = (value: string) => ({ type: "text", value });

describe("text and values", () => {
	it("reads an empty message", () => {
		expect(parseMessage("")).toStrictEqual([]);
	});

	it("reads text around a value", () => {
		expect(parseMessage("Hello { name }!")).toStrictEqual([
			text("Hello "),
			{ type: "value", name: "name" },
			text("!"),
		]);
	});

	it.each(["0", "user_name", "prénom", "名前"])(
		"accepts the name %s",
		(name) => {
			expect(parseMessage(`{${name}}`)).toStrictEqual([
				{ type: "value", name },
			]);
		},
	);

	it("keeps tags and a stray closing brace as text", () => {
		expect(parseMessage("<b>a</b> } #")).toStrictEqual([text("<b>a</b> } #")]);
	});
});

// The apostrophe rules of ICU. Cases from the MIT-licensed messageformat parser tests.
describe("apostrophes", () => {
	it.each([
		["I don't know", "I don't know"],
		["I don''t know", "I don't know"],
		["I see '{many}'", "I see {many}"],
		["I said '{''Wow!''}'", "I said {'Wow!'}"],
		["A'a''a'A", "A'a'a'A"],
		["A'{a''a}'A", "A{a'a}A"],
		["'#' outside a plural", "'#' outside a plural"],
		["never closed '{a", "never closed {a"],
		["ends with '", "ends with '"],
	])("reads %s", (message, expected) => {
		expect(parseMessage(message)).toStrictEqual([text(expected)]);
	});

	it("quotes # inside a plural", () => {
		expect(parseMessage("{n, plural, other {'#' is #}}")).toMatchObject([
			{ cases: [{ key: "other", nodes: [text("# is "), { type: "count" }] }] },
		]);
	});
});

describe("number, date and time", () => {
	it.each(["number", "date", "time"])(
		"reads %s with and without a style",
		(type) => {
			expect(parseMessage(`{a, ${type}}{b,${type}, long }`)).toStrictEqual([
				{ type, name: "a" },
				{ type, name: "b", style: "long" },
			]);
		},
	);
});

describe("plural", () => {
	it("reads the offset, exact cases and #", () => {
		expect(
			parseMessage("{n, plural, offset:1 =0 {none} one {#} other {# more}}"),
		).toStrictEqual([
			{
				type: "plural",
				name: "n",
				ordinal: false,
				offset: 1,
				cases: [
					{ key: "=0", nodes: [text("none")] },
					{ key: "one", nodes: [{ type: "count" }] },
					{ key: "other", nodes: [{ type: "count" }, text(" more")] },
				],
			},
		]);
	});

	it("reads selectordinal as an ordinal plural", () => {
		expect(parseMessage("{n,selectordinal,other{#th}}")).toMatchObject([
			{ type: "plural", ordinal: true, offset: 0 },
		]);
	});
});

describe("select", () => {
	it("reads its cases", () => {
		expect(parseMessage("{role,select,admin{A}other{}}")).toStrictEqual([
			{
				type: "select",
				name: "role",
				cases: [
					{ key: "admin", nodes: [text("A")] },
					{ key: "other", nodes: [] },
				],
			},
		]);
	});

	it("nests in a plural, where its own # is text", () => {
		expect(
			parseMessage("{n, plural, other {# {g, select, other {#}}}}"),
		).toMatchObject([
			{
				cases: [
					{
						nodes: [
							{ type: "count" },
							text(" "),
							{ type: "select", cases: [{ nodes: [text("#")] }] },
						],
					},
				],
			},
		]);
	});
});

describe("mistakes", () => {
	it.each([
		["{", "expected a name at 1"],
		["{}", "expected a name at 1"],
		["{first-name}", 'expected "," at 6'],
		["{name", 'expected "," at 5'],
		["{n, money}", 'unknown type "money" at 9'],
		["{n, number, }", "expected a style at 12"],
		["{n, plural}", 'expected "," at 10'],
		["{n, plural, one {a}}", "missing the other case at 19"],
		["{n, plural, many_ {a} other {b}}", 'unknown plural case "many_" at 17'],
		["{n, plural, other {a} other {b}}", 'repeated case "other" at 27'],
		[
			"{n, plural, offset:9007199254740993 other {a}}",
			"offset too large at 35",
		],
		["{n, plural, offset:x other {a}}", "expected a number at 19"],
		["{n, plural, other {a}", 'expected "}" at 21'],
		["{n, select, other {a", 'expected "}" at 20'],
	])("explains %s", (message, detail) => {
		expect(() => parseMessage(message)).toThrow(`INVALID_MESSAGE: ${detail}`);
	});

	it("refuses endless nesting instead of overflowing the stack", () => {
		const message = "{n, plural, other {".repeat(5000);

		expect(() => parseMessage(message)).toThrow("INVALID_MESSAGE: too deep");
	});
});

const parseTags = (message: string) => parseMessage(message, { tags: true });

// The tag rules of formatjs, which use-intl and react-intl follow.
describe("tags, when they are asked for", () => {
	it("reads a tag with what is inside it", () => {
		expect(parseTags("Read <link>the {what}</link>.")).toStrictEqual([
			text("Read "),
			{
				type: "tag",
				name: "link",
				nodes: [text("the "), { type: "value", name: "what" }],
			},
			text("."),
		]);
	});

	it("reads nested, empty and self-closing tags", () => {
		expect(parseTags("<a><b.c-1></b.c-1></a><br/><hr />")).toStrictEqual([
			{
				type: "tag",
				name: "a",
				nodes: [{ type: "tag", name: "b.c-1", nodes: [] }],
			},
			{ type: "tag", name: "br", nodes: [] },
			{ type: "tag", name: "hr", nodes: [] },
		]);
	});

	it("allows spaces before the end of a tag", () => {
		expect(parseTags("<b >x</b >")).toStrictEqual([
			{ type: "tag", name: "b", nodes: [text("x")] },
		]);
	});

	it("keeps the # of a plural inside a tag", () => {
		expect(parseTags("{n, plural, other {<b>#</b>}}")).toMatchObject([
			{ cases: [{ nodes: [{ type: "tag", nodes: [{ type: "count" }] }] }] },
		]);
	});

	it.each([
		["1 < 2 and <3", "1 < 2 and <3"],
		["'<b>'not a tag'</b>'", "<b>not a tag</b>"],
	])("reads %s as text", (message, expected) => {
		expect(parseTags(message)).toStrictEqual([text(expected)]);
	});

	it.each([
		["<b>x", 'expected "</b>" at 4'],
		["<b>x</i>", 'expected "</b>" at 4'],
		["x</b>", "unexpected closing tag at 1"],
		["<b x>y</b>", 'expected ">" at 3'],
		["{n, plural, other {<b>x}}</b>", 'expected "</b>" at 23'],
	])("explains %s", (message, detail) => {
		expect(() => parseTags(message)).toThrow(`INVALID_MESSAGE: ${detail}`);
	});
});

describe("ICU skeletons", () => {
	it("reads a skeleton inside a case without consuming the enclosing braces", () => {
		const parsed = parseMessage(
			"{n, plural, other {{n, number, :: currency/EUR .00## group-off }}}",
		);
		expect(parsed).toMatchObject([
			{
				cases: [
					{
						nodes: [
							{
								type: "number",
								style: {
									style: "currency",
									currency: "EUR",
									minimumFractionDigits: 2,
									maximumFractionDigits: 4,
									useGrouping: false,
								},
							},
						],
					},
				],
			},
		]);
	});

	it("reads quoted literals, flexible hours and explicit cycles", () => {
		expect(
			parseMessage(
				"{a, time, ::K 'o''clock'}{b, time, ::kk}{c, time, ::jjjj}{d, time, ::J}",
			),
		).toMatchObject([
			{ style: { hour: "numeric", hourCycle: "h11" } },
			{ style: { hour: "2-digit", hourCycle: "h24" } },
			{ style: { hour: "2-digit" } },
			{ style: { hour: "numeric", hourCycle: "h23" } },
		]);
	});

	it("keeps field widths and the requested hour cycle", () => {
		expect(
			parseMessage("{d, date, ::EEEE yyyyMMdd}{d, time, ::hhmmss}"),
		).toStrictEqual([
			{
				type: "date",
				name: "d",
				style: {
					weekday: "long",
					year: "numeric",
					month: "2-digit",
					day: "2-digit",
				},
			},
			{
				type: "time",
				name: "d",
				style: {
					hour: "2-digit",
					hourCycle: "h12",
					minute: "2-digit",
					second: "2-digit",
				},
			},
		]);
	});

	it.each([
		"number, ::",
		"number, ::currency/USD percent",
		"number, ::.0 precision-integer",
		"number, ::.0#0",
		"number, ::currency/USDX",
		"number, ::sign-accounting sign-always",
		"number, ::sign-never ()",
		"number, ::.00* .##",
		"number, ::precision-currency-standard .00",
		"number, ::precision-integer precision-currency-standard",
		"number, ::scientific/+ee/+eee",
		"number, ::.00/@r/@s",
		"number, ::constructor",
		"number, ::scale/NaN",
		"number, ::scale/1x",
		"number, ::scale/0",
		"number, ::fraction",
		"number, ::.0/w/w",
		"number, ::@@/unknown",
		"number, ::per-measure-unit/duration-second",
		"number, ::currency/USD/",
		"number, ::.00 precision-increment/0.05",
		"number, ::precision-increment/0.05 @@",
		"date, ::MMMMMM",
		"date, ::yyyy 'unfinished",
		"date, ::---",
		"time, ::HH a",
		"time, ::SSS S",
		"time, ::vvvv O",
		"date, ::ddddd",
		"date, ::MM L",
		"time, ::HHhh",
		"time, ::mm mm",
		"time, ::xyz",
	])("rejects %s with a message position", (style) => {
		expect(() => parseMessage(`Price {x, ${style}}`)).toThrow(
			/INVALID_MESSAGE: .* at \d+/u,
		);
	});
});
