import { describe, expect, it } from "tstyche";

import type { DateStyle, NumberStyle } from "./styles.types.ts";

describe("NumberStyle", () => {
	it("names a currency that exists", () => {
		expect<NumberStyle>().type.toBeAssignableFrom<{
			style: "currency";
			currency: "EUR";
		}>();
		expect<NumberStyle>().type.not.toBeAssignableFrom<{
			style: "currency";
			currency: "EURO";
		}>();
		expect<NumberStyle>().type.not.toBeAssignableFrom<{ style: "currency" }>();
	});

	it("names a unit that exists", () => {
		expect<NumberStyle>().type.toBeAssignableFrom<{
			style: "unit";
			unit: "kilometer";
		}>();
		expect<NumberStyle>().type.toBeAssignableFrom<{
			style: "unit";
			unit: "kilometer-per-hour";
		}>();
		expect<NumberStyle>().type.not.toBeAssignableFrom<{
			style: "unit";
			unit: "kilometr";
		}>();
		expect<NumberStyle>().type.not.toBeAssignableFrom<{ style: "unit" }>();
	});
});

describe("DateStyle", () => {
	it("has ready-made styles or parts, because Intl cannot write both", () => {
		expect<DateStyle>().type.toBeAssignableFrom<{
			dateStyle: "long";
			timeStyle: "short";
		}>();
		expect<DateStyle>().type.toBeAssignableFrom<{
			month: "long";
			hour: "numeric";
		}>();
		expect<DateStyle>().type.not.toBeAssignableFrom<{
			dateStyle: "long";
			hour: "numeric";
		}>();
	});
});
