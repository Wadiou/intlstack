import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { memoize } from "../utils/memoize.ts";
import type { Format, NativeFormat, WithParts } from "./formats.types.ts";
import type { StyleContext } from "./styles.types.ts";

/** A function of the app that writes a value. */
type StyleFunction<Value> = (value: Value, context: StyleContext) => string;

/** What makes one kind of format different from another. */
type StyledFormatOptions<Options extends object, Value> = {
	/** Locale to write in. */
	readonly locale: string;
	readonly timeZone?: string | undefined;
	/** Every style, by name. */
	readonly styles: Readonly<Record<string, Options | StyleFunction<Value>>>;
	/** Name of the style used when a message names none. */
	readonly unnamed: string;
	/** Turns `Intl` options into a format. */
	readonly build: (options: Options) => Format<Value>;
};

/**
 * Tells `Intl` options apart from a function of the app.
 *
 * @param style - A style, in either form
 * @returns Whether it is `Intl` options
 */
function isOptions<Options extends object, Value>(
	style: Options | StyleFunction<Value>,
): style is Options {
	return typeof style === "object";
}

/**
 * Creates a function that formats a value with a style chosen by name.
 *
 * **Details**
 *
 * A format is built the first time its style is used, then kept. Building an `Intl` object costs about 50
 * times more than using one. The names come from the messages of the app, so the number kept is small.
 *
 * **Example** (One style with options, and one that is a function)
 *
 * ```ts
 * const format = createStyledFormat<{ digits: number }, number>({
 * 	locale: "en",
 * 	styles: { short: { digits: 1 }, loud: (value) => `${value}!` },
 * 	unnamed: "short",
 * 	build:
 * 		({ digits }) =>
 * 		(value) =>
 * 			value.toFixed(digits),
 * });
 *
 * format(2.34); // => "2.3"
 * format(5, "loud"); // => "5!"
 * format(5, "quiet"); // throws UNKNOWN_FORMAT
 * ```
 *
 * @internal
 * @param options - Locale, styles and how to build a format
 * @returns The format function. It throws `UNKNOWN_FORMAT` for a name that is not in `styles`
 */
export function createStyledFormat<Options extends object, Value>(
	options: StyledFormatOptions<Options, Value>,
): WithParts<Value, Options> {
	const { locale, unnamed, build } = options;

	// A Map, so a name such as "constructor" finds nothing.
	const styles = new Map(Object.entries(options.styles));

	// Named presets live for the lifetime of this locale.
	const resolve = (
		name: string,
		overrides?: Partial<Options>,
	): Format<Value> => {
		const style = styles.get(name);
		if (!style) throw new IntlstackError("UNKNOWN_FORMAT", { detail: name });
		if (isOptions(style))
			return build(overrides ? { ...style, ...overrides } : style);

		if (overrides) throw new IntlstackError("INVALID_VALUE", { detail: name });

		return (value) => style(value, { locale, timeZone: options.timeZone });
	};

	const formatOf = memoize((name: string) => resolve(name));

	// Parsed skeletons are frozen. A discarded message can release its native formatter.
	const compiled = new WeakMap<Options, Format<Value>>();
	const select = (style?: string | Options, overrides?: Partial<Options>) => {
		if (typeof style === "object") {
			if (!Object.isFrozen(style)) return build(style);
			const existing = compiled.get(style);
			if (existing) return existing;
			const format = build(style);
			compiled.set(style, format);
			return format;
		}

		const name = style ?? unnamed;
		return overrides ? resolve(name, overrides) : formatOf(name);
	};

	const formatToParts: WithParts<Value, Options>["formatToParts"] = (
		value,
		style,
		overrides,
	) => {
		const format = select(style, overrides);
		// A custom function can only supply the final text.
		return format.parts?.(value) ?? [{ type: "literal", value: format(value) }];
	};

	return Object.assign(
		(value: Value, style?: string | Options, overrides?: Partial<Options>) =>
			select(style, overrides)(value),
		{ select, formatToParts },
	);
}

/**
 * Reuse the same native formatter for a single value, its parts and ranges.
 * @param formatter - The resolved number or date preset
 * @returns A writer with the operations provided by this runtime
 */
export function nativeFormat<Value>(
	formatter: NativeFormat<Value>,
): Format<Value> {
	return Object.assign((value: Value) => formatter.format(value), {
		parts: (value: Value) => formatter.formatToParts(value),
		native: formatter,
	});
}
