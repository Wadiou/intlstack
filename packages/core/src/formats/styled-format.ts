import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { StyleContext } from "./formats.types.ts";

/** Writes one value as text. */
type Format<Value> = (value: Value) => string;

/** A function of the app that writes a value. */
type StyleFunction<Value> = (value: Value, context: StyleContext) => string;

/** What makes one kind of format different from another. */
type StyledFormatOptions<Options extends object, Value> = {
	/** Locale to write in. */
	readonly locale: string;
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
 * @internal
 * @param options - Locale, styles and how to build a format
 * @returns The format function. It throws `UNKNOWN_FORMAT` for a name that is not in `styles`
 */
export function createStyledFormat<Options extends object, Value>(
	options: StyledFormatOptions<Options, Value>,
): (value: Value, style?: string) => string {
	const { locale, unnamed, build } = options;
	// A Map, so a name such as "constructor" finds nothing.
	const styles = new Map(Object.entries(options.styles));
	const built = new Map<string, Format<Value>>();

	return (value, name = unnamed) => {
		let format = built.get(name);
		if (!format) {
			const style = styles.get(name);
			if (!style) throw new IntlstackError("UNKNOWN_FORMAT", { detail: name });
			format = isOptions(style)
				? build(style)
				: (given) => style(given, { locale });
			built.set(name, format);
		}
		return format(value);
	};
}
