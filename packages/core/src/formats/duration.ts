import { IntlstackError } from "../core/errors/intlstack-error.ts";
/** Integer components of a duration, from largest to smallest. */
export type Duration = Partial<
	Record<
		| "years"
		| "months"
		| "weeks"
		| "days"
		| "hours"
		| "minutes"
		| "seconds"
		| "milliseconds"
		| "microseconds"
		| "nanoseconds",
		number
	>
>;
/** Presentation options supported by Intl.DurationFormat. */
export type DurationOptions = {
	readonly style?: "long" | "short" | "narrow" | "digital";
	readonly fractionalDigits?: number;
};

/** Local typing keeps the library usable with older TypeScript Intl declarations. */
type DurationConstructor = new (
	locale: string,
	options?: DurationOptions,
) => { format: (value: Duration) => string };

/**
 * Uses native duration formatting when available.
 * @param locale - Resolved language
 * @param value - Duration components
 * @param options - Display style
 * @returns A localized duration
 */
export function formatDuration(
	locale: string,
	value: Duration,
	options?: DurationOptions,
): string {
	const { DurationFormat } = Intl as typeof Intl & {
		DurationFormat?: DurationConstructor;
	};
	if (!DurationFormat)
		throw new IntlstackError("INVALID_VALUE", {
			detail: "Intl.DurationFormat is unavailable",
		});
	return new DurationFormat(locale, options).format(value);
}
