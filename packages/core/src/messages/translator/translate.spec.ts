import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../../config/config.types.ts";
import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { createTranslate } from "./translate.ts";

type FormatOf = Parameters<typeof createTranslate>[0]["formatOf"];

const messages = { ca: { a: "ca a" }, es: { a: "es a", b: "es b" } };

/** Builds the function with fakes, so these specs need neither a parser nor `Intl`. */
function setup(formatOf: FormatOf = (locale) => (text) => `${locale}:${text}`) {
	const onError = vi.fn<Behaviour["onError"]>();
	const translate = createTranslate({
		locale: "ca",
		chain: ["ca", "es", "en"],
		messages,
		formatOf,
		onError,
		onMissing: ({ key, locale, error }) => `[${locale} ${key} ${error.code}]`,
	});
	return { onError, translate };
}

describe(createTranslate, () => {
	it("uses the first locale that has the text, and writes in that locale", () => {
		const { onError, translate } = setup();

		expect(translate("a")).toBe("ca:ca a");
		expect(translate("b")).toBe("es:es b");
		expect(onError).not.toHaveBeenCalled();
	});

	it("passes the values on", () => {
		const { translate } = setup(
			() => (_text, values) => JSON.stringify(values),
		);

		expect(translate("a", { n: 1 })).toBe('{"n":1}');
		expect(translate("a")).toBe("{}");
	});

	it("reports a text no locale has, and shows what the app chose", () => {
		const { onError, translate } = setup();

		expect(translate("c")).toBe("[ca c MISSING_MESSAGE]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ message: "MISSING_MESSAGE: c" }),
			{ key: "c", locale: "ca" },
		);
	});

	it("reports a text that cannot be written, instead of throwing", () => {
		const problem = new IntlstackError("MISSING_VALUE", { detail: "n" });
		const { onError, translate } = setup(() => () => {
			throw problem;
		});

		expect(translate("a")).toBe("[ca a MISSING_VALUE]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(problem, {
			key: "a",
			locale: "ca",
		});
	});

	it("wraps an error that is not ours, such as one from a style of the app", () => {
		const cause = new RangeError("bad currency");
		const { onError, translate } = setup(() => () => {
			throw cause;
		});

		expect(translate("a")).toBe("[ca a FORMAT_FAILED]");
		expect(onError.mock.calls[0]?.[0]).toMatchObject({
			code: "FORMAT_FAILED",
			cause,
		});
	});
});
