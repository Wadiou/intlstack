import type {
	Calendar,
	Currency,
	NumberingSystem,
	SimpleUnit,
	TimeZone,
} from "./intl-names.types.ts";

/**
 * A unit, alone or for each of another: `kilometer`, `kilometer-per-hour`.
 *
 * **Example** (A weight and a speed)
 *
 * ```ts
 * const weight: Unit = "kilogram";
 * const speed: Unit = "kilometer-per-hour";
 * ```
 */
export type Unit = SimpleUnit | `${SimpleUnit}-per-${SimpleUnit}`;

/** What a number is: a plain one, a price, or a measure. A price needs its currency, and a measure its unit. */
type NumberKind =
	| {
			readonly style?: "decimal" | "percent";
			readonly currency?: never;
			readonly unit?: never;
	  }
	| {
			readonly style: "currency";
			readonly currency: Currency;
			readonly unit?: never;
	  }
	| {
			readonly style: "unit";
			readonly unit: Unit;
			readonly currency?: never;
	  };

/**
 * The options of `Intl.NumberFormat`, stricter than those of TypeScript.
 *
 * **Details**
 *
 * TypeScript takes any string as a currency, a unit or digits. Here they must exist, and a price must
 * name its currency and a measure its unit.
 *
 * **Example** (A price, a measure, and a price without a currency)
 *
 * ```ts
 * const price: NumberOptions = { style: "currency", currency: "EUR" };
 * const speed: NumberOptions = { style: "unit", unit: "kilometer-per-hour" };
 * const wrong: NumberOptions = { style: "currency" }; // type error
 * ```
 */
export type NumberOptions = Omit<
	Intl.NumberFormatOptions,
	"style" | "currency" | "unit" | "numberingSystem"
> &
	NumberKind & { readonly numberingSystem?: NumberingSystem };

/** The parts of a date that can be chosen one by one. */
type DatePart =
	| "weekday"
	| "era"
	| "year"
	| "month"
	| "day"
	| "dayPeriod"
	| "hour"
	| "minute"
	| "second"
	| "fractionalSecondDigits"
	| "timeZoneName";

/** Either ready-made styles, or parts. `Intl` cannot write both together. */
type DateLook =
	| (Pick<Intl.DateTimeFormatOptions, "dateStyle" | "timeStyle"> &
			Readonly<Partial<Record<DatePart, never>>>)
	| (Pick<Intl.DateTimeFormatOptions, DatePart> & {
			readonly dateStyle?: never;
			readonly timeStyle?: never;
	  });

/**
 * The options of `Intl.DateTimeFormat`, stricter than those of TypeScript.
 *
 * **Details**
 *
 * TypeScript takes any string as a time zone, a calendar or digits. Here they must exist. A date is written
 * with ready-made styles or with parts, never both, because `Intl` throws on that.
 *
 * **Example** (A ready-made style, parts, and both)
 *
 * ```ts
 * const ready: DateOptions = { dateStyle: "long", timeStyle: "short" };
 * const parts: DateOptions = { month: "long", year: "numeric" };
 * const wrong: DateOptions = { dateStyle: "long", hour: "numeric" }; // type error
 * ```
 */
export type DateOptions = Omit<
	Intl.DateTimeFormatOptions,
	| DatePart
	| "dateStyle"
	| "timeStyle"
	| "timeZone"
	| "calendar"
	| "numberingSystem"
> &
	DateLook & {
		readonly timeZone?: TimeZone;
		readonly calendar?: Calendar;
		readonly numberingSystem?: NumberingSystem;
	};
