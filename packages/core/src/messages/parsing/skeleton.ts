import { IntlstackError } from "../../core/errors/intlstack-error.ts";

/**
 * Reject unsupported fields rather than silently displaying a different value.
 * @param token - Unsupported ICU field
 * @returns Never
 */
function unsupported(token: string): never {
	throw new IntlstackError("INVALID_MESSAGE", {
		detail: `Unsupported skeleton: ${token}`,
	});
}

/**
 * Translates common ICU number skeletons once during message parsing.
 * @param source - Fields following the double colon
 * @returns Number formatting options
 */
export function numberSkeleton(source: string): Intl.NumberFormatOptions {
	const options: Intl.NumberFormatOptions = {};
	for (const token of source.trim().split(/\s+/u)) {
		if (/^currency\/[a-z]{3}$/iu.test(token)) {
			options.style = "currency";
			options.currency = token.slice(9);
		} else if (token === "percent" || token === "%") options.style = "percent";
		else if (token === "precision-integer") options.maximumFractionDigits = 0;
		else if (token === "group-off") options.useGrouping = false;
		else if (token === "sign-always") options.signDisplay = "always";
		else if (token === "compact-short" || token === "compact-long") {
			options.notation = "compact";
			options.compactDisplay = token === "compact-long" ? "long" : "short";
		} else if (/^\.0*#*$/u.test(token) && token.length > 1) {
			options.minimumFractionDigits =
				token.lastIndexOf("0") < 0 ? 0 : token.lastIndexOf("0");
			options.maximumFractionDigits = token.length - 1;
		} else unsupported(token);
	}

	return options;
}

const widths = new Map<number, "long" | "narrow">([
	[4, "long"],
	[5, "narrow"],
]);

/**
 * ICU field runs select components. Intl chooses their localized order.
 * @param source - Date or time skeleton
 * @returns Date and time formatting options
 */
export function dateSkeleton(source: string): Intl.DateTimeFormatOptions {
	const options: Intl.DateTimeFormatOptions = {};
	const fields = source
		.split(/\s/u)
		.join("")
		.match(/(?<field>.)\k<field>*/gu);
	if (!fields) return unsupported(source);
	for (const run of fields) {
		const n = run.length;
		const digits = n === 2 ? "2-digit" : "numeric";
		const text = widths.get(n) ?? "short";
		switch (run[0]) {
			case "y": {
				options.year = digits;
				break;
			}

			case "L":
			case "M": {
				options.month = n <= 2 ? digits : text;
				break;
			}

			case "d": {
				options.day = digits;
				break;
			}

			case "E": {
				options.weekday = text;
				break;
			}

			case "j":
			case "H":
			case "h": {
				options.hour = digits;
				if (run[0] !== "j") options.hourCycle = run[0] === "H" ? "h23" : "h12";
				break;
			}

			case "m": {
				options.minute = digits;
				break;
			}

			case "s": {
				options.second = digits;
				break;
			}

			case "z": {
				options.timeZoneName = n >= 4 ? "long" : "short";
				break;
			}

			default: {
				unsupported(run);
			}
		}
	}

	return options;
}
