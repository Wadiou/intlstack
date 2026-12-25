import { defineConfig } from "intlstack";
import { describe, expect, it } from "tstyche";

import { defineRouting } from "./define-routing.ts";

const config = defineConfig({ locales: ["en", "ar"], defaultLocale: "en" });

describe("defineRouting", () => {
	it("knows the languages of the config", () => {
		const routing = defineRouting({ config });

		expect(routing.delocalizeUrl("/ar").locale).type.toBe<
			"en" | "ar" | undefined
		>();
		expect(routing.localizeUrl).type.toBeCallableWith("/", "ar");
		expect(routing.localizeUrl).type.not.toBeCallableWith("/", "de");
	});

	it("takes prefixes for those languages only", () => {
		expect(defineRouting).type.toBeCallableWith({
			config,
			prefixes: { ar: "arabic" },
		});
		expect(defineRouting).type.not.toBeCallableWith({
			config,
			prefixes: { de: "german" },
		});
	});
});
