import { describe, expect, it } from "tstyche";

import type { LocaleTag } from "./locales.types.ts";

describe("LocaleTag", () => {
	it("keeps what looks like a locale", () => {
		expect<LocaleTag<"en">>().type.toBe<"en">();
		expect<LocaleTag<"fil">>().type.toBe<"fil">();
		expect<LocaleTag<"zh-Hant-HK">>().type.toBe<"zh-Hant-HK">();
	});

	it("refuses a language that is too long or too short", () => {
		expect<LocaleTag<"english">>().type.toBe<never>();
		expect<LocaleTag<"e">>().type.toBe<never>();
	});

	it("refuses an underscore, because Intl needs a dash", () => {
		expect<LocaleTag<"en_US">>().type.toBe<never>();
	});

	it("checks each locale of a list", () => {
		expect<LocaleTag<"en" | "english">>().type.toBe<"en">();
	});

	it("lets a plain string pass, to be checked when the app runs", () => {
		expect<LocaleTag<string>>().type.toBe<string>();
	});
});
