import type {
	Calendar,
	Currency,
	NumberingSystem,
	SimpleUnit,
	TimeZone,
} from "./intl-names.types.ts";

/** A unit, alone or for each of another: `kilometer`, `kilometer-per-hour`. */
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

/** The options of `Intl.NumberFormat`, with the names it knows. TypeScript takes any string for them. */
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

/** The options of `Intl.DateTimeFormat`, with the names it knows. TypeScript takes any string for them. */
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
