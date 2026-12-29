import type { FormatRelativeTime } from "./formats.types.ts";
import { createStyledFormat } from "./styled-format.ts";
import type { Formats, RelativeTime } from "./styles.types.ts";

const day = 24 * 60 * 60 * 1000;

/**
 * Each unit in milliseconds, with the count from which the next one is used. Months and years are averages.
 * A month is 4.35 weeks, so 4 weeks is still said in weeks.
 */
const units = [
	["second", 1000, 60],
	["minute", 60 * 1000, 60],
	["hour", 60 * 60 * 1000, 24],
	["day", day, 7],
	["week", 7 * day, 5],
	["month", (365 / 12) * day, 12],
] as const;

/** The built-in styles: the lengths of text `Intl` knows. */
const relativeTimeStyles = {
	long: { style: "long" },
	short: { style: "short" },
	narrow: { style: "narrow" },
} satisfies Record<string, Intl.RelativeTimeFormatOptions>;

/**
 * The name of a built-in style for relative times.
 *
 * **Example** (The style of "3 mo. ago")
 *
 * ```ts
 * const style: RelativeTimeStyleName = "short";
 * ```
 */
export type RelativeTimeStyleName = keyof typeof relativeTimeStyles;

/**
 * Says a duration in the largest unit that fits.
 *
 * **Details**
 *
 * The count is rounded before the unit is chosen, so 59.6 minutes is 1 hour and never 60 minutes.
 *
 * **Example** (Three days ago, and almost an hour from now)
 *
 * ```ts
 * const minute = 60 * 1000;
 *
 * toRelativeTime(-3 * 24 * 60 * minute); // => { count: -3, unit: "day" }
 * toRelativeTime(59.6 * minute); // => { count: 1, unit: "hour" }
 * ```
 *
 * @internal
 * @param milliseconds - The duration. Negative in the past
 * @returns The rounded count and its unit
 */
export function toRelativeTime(milliseconds: number): RelativeTime {
	// Round the magnitude first so half units round away from zero in both directions.
	const round = (length: number) =>
		Math.sign(milliseconds) * Math.round(Math.abs(milliseconds) / length) + 0;

	// The smallest unit whose count stays under its limit: 90 minutes => 2 hours
	for (const [unit, length, limit] of units) {
		const count = round(length);

		if (Math.abs(count) < limit) return { count, unit };
	}

	// A year or more.
	return { count: round(365 * day), unit: "year" };
}

/**
 * Creates the relative time format of one locale.
 *
 * **Details**
 *
 * It says "1 day ago" and not "yesterday", because 24 hours ago can be another day than yesterday. A style of
 * the app with `numeric: "auto"` changes that. Less than half a second is "now".
 *
 * **Example** (In English)
 *
 * ```ts
 * const format = createRelativeTimeFormat("en");
 *
 * format({ count: -3, unit: "month" }); // => "3 months ago"
 * format({ count: -3, unit: "month" }, "short"); // => "3 mo. ago"
 * ```
 *
 * @internal
 * @param locale - Locale to write in
 * @param styles - Styles of the app, by name
 * @returns The format function. `long` is used when no style is named
 */
export function createRelativeTimeFormat(
	locale: string,
	styles?: Formats["relativeTime"],
): FormatRelativeTime {
	return createStyledFormat<Intl.RelativeTimeFormatOptions, RelativeTime>({
		locale,
		styles: { ...relativeTimeStyles, ...styles },
		unnamed: "long",
		build: (options) => {
			const format = new Intl.RelativeTimeFormat(locale, options);

			// Writes 0 seconds as "now", and not as "in 0 seconds".
			const now = new Intl.RelativeTimeFormat(locale, {
				...options,
				numeric: "auto",
			});

			const select = (count: number) => (count === 0 ? now : format);
			return Object.assign(
				({ count, unit }: RelativeTime) => select(count).format(count, unit),
				{
					parts: ({ count, unit }: RelativeTime) =>
						select(count).formatToParts(count, unit),
				},
			);
		},
	});
}
