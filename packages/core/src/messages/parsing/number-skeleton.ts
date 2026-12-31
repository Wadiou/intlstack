import type { Reader } from "./reader.ts";

/** Scale is applied to the input. All other fields are passed to Intl.NumberFormat. */
export type NumberSkeleton = Intl.NumberFormatOptions & { scale?: number };

const increments = [
	1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000,
] as const;
const part = /[^\s{}/]+/uy;
const spaces = /\s*/uy;

// Each alias has the same effect as the spelled-out stem.
const stems = /* @__PURE__ */ buildStems();

/** Build the lookup once for all messages.
 * @returns Number options by stem and shorthand
 */
function buildStems() {
	const table = new Map<string, NumberSkeleton>();

	/**
	 * Register aliases together.
	 * @param names - Space-separated spellings
	 * @param options - Shared native options
	 * @returns Nothing
	 */
	function register(names: string, options: NumberSkeleton): void {
		for (const name of names.split(" ")) table.set(name, options);
	}

	register("percent % %x100", { style: "percent" });
	register("base-unit", { style: "decimal" });
	register("latin", { numberingSystem: "latn" });
	register("group-off ,_", { useGrouping: false });
	register("group-auto", { useGrouping: "auto" });
	register("group-min2 ,?", { useGrouping: "min2" });
	register("group-on-aligned ,!", { useGrouping: "always" });
	register("notation-simple", { notation: "standard" });
	register("compact-short K", { notation: "compact", compactDisplay: "short" });
	register("compact-long KK", { notation: "compact", compactDisplay: "long" });
	register("unit-width-short", {
		currencyDisplay: "symbol",
		unitDisplay: "short",
	});
	register("unit-width-narrow", {
		currencyDisplay: "narrowSymbol",
		unitDisplay: "narrow",
	});
	register("unit-width-full-name", {
		currencyDisplay: "name",
		unitDisplay: "long",
	});
	register("unit-width-iso-code", { currencyDisplay: "code" });
	register("sign-auto", { signDisplay: "auto" });
	register("sign-never +_", { signDisplay: "never" });
	register("sign-accounting ()", { currencySign: "accounting" });
	for (const [suffix, symbol, signDisplay] of [
		["always", "!", "always"],
		["except-zero", "?", "exceptZero"],
		["negative", "-", "negative"],
	] as const) {
		register(`sign-${suffix} +${symbol}`, { signDisplay });
		register(`sign-accounting-${suffix} ()${symbol}`, {
			currencySign: "accounting",
			signDisplay,
		});
	}

	for (const [name, roundingMode] of Object.entries({
		floor: "floor",
		ceiling: "ceil",
		down: "trunc",
		up: "expand",
		"half-even": "halfEven",
		"half-down": "halfTrunc",
		"half-up": "halfExpand",
		"half-ceiling": "halfCeil",
		"half-floor": "halfFloor",
	} as const))
		register(`rounding-mode-${name}`, { roundingMode });
	return table;
}

/**
 * Read required @ digits, optional # digits and rounding priority.
 * @param stem - Significant digit pattern
 * @returns Options for a valid pattern
 */
function significant(stem: string): NumberSkeleton | undefined {
	if (!/^@+(?:[+*]|#+)?[rs]?$/u.test(stem)) return;
	const digits = stem.replace(/[rs]$/u, "");
	const minimum = digits.lastIndexOf("@") + 1;
	if (minimum > 21 || (digits.length > 21 && digits.endsWith("#"))) return;
	const options: NumberSkeleton = { minimumSignificantDigits: minimum };
	if (!/[+*]$/u.test(digits)) options.maximumSignificantDigits = digits.length;
	if (stem.endsWith("r")) options.roundingPriority = "morePrecision";
	if (stem.endsWith("s")) options.roundingPriority = "lessPrecision";
	return options;
}

/**
 * Preserve trailing zeroes. For example, 0.50 rounds by 50 hundredths.
 * @param value - Decimal increment
 * @returns Options for an ECMA-402 increment
 */
function increment(value: string): NumberSkeleton | undefined {
	if (!/^(?:\d+|\d*\.\d+)$/u.test(value)) return;
	const places = value.split(".")[1]?.length ?? 0;
	const amount = Number(value.replace(".", ""));
	const roundingIncrement = increments.find(
		(candidate) => candidate === amount,
	);
	if (!roundingIncrement || places > 100) return;
	return {
		roundingIncrement,
		minimumFractionDigits: places,
		maximumFractionDigits: places,
	};
}

/**
 * Read the precision before any optional rounding modifiers.
 * @param stem - Precision name or pattern
 * @returns Options for a valid precision
 */
function fraction(stem: string): NumberSkeleton | undefined {
	if (stem === "." || stem === "precision-integer")
		return { maximumFractionDigits: 0 };
	if (stem === ".*" || stem === "precision-unlimited")
		return { minimumFractionDigits: 0, maximumFractionDigits: 100 };
	if (stem === "precision-currency-standard") return {};

	if (!/^\.(?:0+[*+]?|0*#+)$/u.test(stem)) return;
	const minimum = stem.lastIndexOf("0");
	const options: NumberSkeleton = {};
	if (minimum > 0) options.minimumFractionDigits = minimum;
	if (!/[*+]$/u.test(stem)) options.maximumFractionDigits = stem.length - 1;
	if (
		(options.minimumFractionDigits ?? 0) > 100 ||
		(options.maximumFractionDigits ?? 0) > 100
	)
		return;
	return options;
}

/** Read a stem with one slash argument.
 * @param stem - Option name
 * @param arg - Argument text
 * @returns Options for a valid argument
 */
function parameter(stem: string, arg: string): NumberSkeleton | undefined {
	if (stem === "currency" && /^[a-z]{3}$/iu.test(arg))
		return { style: "currency", currency: arg };
	if (stem === "integer-width" && /^\*0{1,21}$/u.test(arg))
		return { minimumIntegerDigits: arg.length - 1 };
	if (stem === "numbering-system" && /^[a-z\d]{3,8}$/iu.test(arg))
		return { numberingSystem: arg };
	if (
		stem === "scale" &&
		/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(arg) &&
		Number.isFinite(Number(arg)) &&
		Number(arg) > 0
	)
		return { scale: Number(arg) };
}

/** Parse a concise width, optionally prefixed by E or EE and a sign.
 * @param stem - Pattern such as EE+?000
 * @returns Options including the minimum integer width
 */
function concise(stem: string): NumberSkeleton | undefined {
	const zero = stem.indexOf("0");
	const width = stem.length - zero;
	if (width > 21) return;
	const options: NumberSkeleton = { minimumIntegerDigits: width };
	if (stem.startsWith("E"))
		options.notation = stem.startsWith("EE") ? "engineering" : "scientific";
	if (stem.includes("+"))
		Object.assign(options, stems.get(stem.slice(stem.indexOf("+"), zero)));
	return options;
}

/** Parse a number style up to the closing brace of its message argument.
 * @param reader - Reader just after the double colon
 * @returns Native options plus an optional scale
 */
export function numberSkeleton(reader: Reader): NumberSkeleton {
	const result: NumberSkeleton = {};
	let denominator = "";

	/**
	 * Check before assignment so conflicts fail in either order.
	 * @param options - One stem or modifier
	 * @returns Nothing
	 */
	function add(options: NumberSkeleton | undefined): void {
		if (!options) return reader.fail("invalid number token");
		// Accounting and sign display belong to a single sign stem.
		if (
			(options.signDisplay || options.currencySign) &&
			(result.signDisplay || result.currencySign)
		)
			reader.fail("conflicting signs");
		if (Object.keys(options).some((key) => key in result))
			reader.fail("conflicting number tokens");
		Object.assign(result, options);
	}

	/** A denominator can appear before its numerator.
	 * @param stem - Unit or per-unit name
	 * @param arg - Unit identifier
	 * @returns Nothing
	 */
	function readUnit(stem: string, arg: string): void {
		const unit = stem === "unit" ? arg : arg.slice(arg.indexOf("-") + 1);
		if (!/^[a-z]+(?:-[a-z]+)*$/u.test(unit)) reader.fail("invalid unit");
		if (stem === "per-measure-unit") {
			if (denominator) reader.fail("duplicate per unit");
			denominator = unit;
		} else add({ style: "unit", unit });
	}

	const option = () => reader.take(part) || reader.fail("empty number option");

	// Some precision stems set no Intl options, so property checks alone miss duplicates.
	let hasFraction = false;

	/** Read a precision stem and its significant-digit or trailing-zero modifiers.
	 * @param stem - The first part of the precision token
	 * @returns Nothing
	 */
	function readPrecision(stem: string): void {
		if (stem.startsWith("@")) add(significant(stem));
		else {
			if (hasFraction) reader.fail("conflicting fraction precision");
			hasFraction = true;
			if (stem === "precision-increment") {
				reader.expect("/");
				add(increment(option()));
			} else add(fraction(stem));
		}

		while (reader.skip("/")) {
			const modifier = option();
			add(
				modifier === "w"
					? { trailingZeroDisplay: "stripIfInteger" }
					: significant(modifier),
			);
		}
	}

	/** Read sign modifiers and check the exponent width, which Intl cannot set.
	 * @param notation - Exponential notation style
	 * @returns Nothing
	 */
	function readNotation(notation: "scientific" | "engineering"): void {
		add({ notation });
		let width = false;
		while (reader.skip("/")) {
			const modifier = option();
			if (/^\+e+$/u.test(modifier)) {
				if (width) reader.fail("duplicate exponent width");
				width = true;
				continue;
			}

			const sign = stems.get(modifier);
			if (!sign?.signDisplay && !sign?.currencySign)
				reader.fail("invalid notation option");
			add(sign);
		}
	}

	/** Read a single stem and its slash options.
	 * @param stem - The first part of a number token
	 * @returns Nothing
	 */
	function token(stem: string): void {
		const fixed = stems.get(stem);
		if (fixed) return add(fixed);
		if (/^(?:[.@]|precision-)/u.test(stem)) return readPrecision(stem);
		if (stem === "scientific" || stem === "engineering")
			return readNotation(stem);
		if (/^(?:EE?(?:\+[!?])?)?0+$/u.test(stem)) return add(concise(stem));
		reader.expect("/");
		if (
			stem === "per-measure-unit" ||
			stem === "measure-unit" ||
			stem === "unit"
		)
			readUnit(stem, option());
		else add(parameter(stem, option()));
	}

	reader.take(spaces);
	do {
		token(option());
		if (!reader.take(spaces)) break;
	} while (!reader.done() && !reader.sees("}"));

	if (denominator) {
		if (!result.unit) reader.fail("missing numerator unit");
		result.unit += `-per-${denominator}`;
	}

	if (result.roundingIncrement && result.minimumSignificantDigits)
		reader.fail("conflicting precision");
	return result;
}
