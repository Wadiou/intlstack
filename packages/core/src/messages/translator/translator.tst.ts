import { describe, expect, it } from "tstyche";

import type { DefaultMessages } from "./translator.types.ts";

type En = { title: string };
type Fr = { title: string; extra: string };

describe("DefaultMessages", () => {
	it("gives the messages of the default locale", () => {
		expect<DefaultMessages<"en", { en: En; fr: Fr }>>().type.toBe<En>();
		expect<DefaultMessages<"fr", { en: En; fr: Fr }>>().type.toBe<Fr>();
	});

	it("is never when they were not loaded", () => {
		expect<DefaultMessages<"en", { fr: Fr }>>().type.toBe<never>();
	});
});
