import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../../config/config.types.ts";
import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { createTranslate } from "./translate.ts";
import type { MessageWriter } from "./translator.types.ts";

/** A writer that only writes text. */
const writer = (
	write: MessageWriter["write"],
	writeRich: MessageWriter["writeRich"] = () => [],
): MessageWriter => ({ write, writeRich });

const messages = {
	ca: { a: "ca {a}", plain: "Shop" },
	es: {
		a: "es {a}",
		b: "es {b}",
		group: { c: "es {c}" },
		plainFallback: "Tienda",
	},
};

/** Builds the function with fakes, so these specs need neither a parser nor `Intl`. */
function setup(
	writerOf = (locale: string) => writer((text) => `${locale}:${text}`),
	namespace?: string,
) {
	const onError = vi.fn<Behaviour["onError"]>();
	const translate = createTranslate({
		locale: "ca",
		chain: ["ca", "es", "en"],
		messages,
		writerOf,
		namespace,
		onError,
		onMissing: ({ key, locale, error }) => `[${locale} ${key} ${error.code}]`,
	});
	return { onError, translate };
}

describe(createTranslate, () => {
	it("reads raw and literal text without initializing a writer", () => {
		const writerOf = vi.fn<() => MessageWriter>(() =>
			writer(() => "formatted"),
		);
		const { translate } = setup(writerOf);

		expect(translate.raw("b")).toBe("es {b}");
		expect(translate("plain")).toBe("Shop");
		expect(translate.rich("plainFallback")).toStrictEqual(["Tienda"]);
		expect(writerOf).not.toHaveBeenCalled();
	});

	it("uses the first locale that has the text, and writes in that locale", () => {
		const { onError, translate } = setup();

		expect(translate("a")).toBe("ca:ca {a}");
		expect(translate("b")).toBe("es:es {b}");
		expect(onError).not.toHaveBeenCalled();
	});

	it("passes the values on", () => {
		const { translate } = setup(() =>
			writer((_text, values) => JSON.stringify(values)),
		);

		expect(translate("a", { n: 1 })).toBe('{"n":1}');
		expect(translate("a")).toBe("{}");
	});

	it("reports a text no locale has, and shows what the app chose", () => {
		const { onError, translate } = setup();

		expect(translate("c")).toBe("[ca c MISSING_MESSAGE]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				message: expect.stringContaining("MISSING_MESSAGE: c"),
			}),
			{ key: "c", locale: "ca" },
		);
	});

	it("reports a text that cannot be written, instead of throwing", () => {
		const problem = new IntlstackError("MISSING_VALUE", { detail: "n" });
		const { onError, translate } = setup(() =>
			writer(() => {
				throw problem;
			}),
		);

		expect(translate("a")).toBe("[ca a MISSING_VALUE]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(problem, {
			key: "a",
			locale: "ca",
		});
	});

	it("wraps an error that is not ours, such as one from a style of the app", () => {
		const cause = new RangeError("bad currency");
		const { onError, translate } = setup(() =>
			writer(() => {
				throw cause;
			}),
		);

		expect(translate("a")).toBe("[ca a FORMAT_FAILED]");
		expect(onError.mock.calls[0]?.[0]).toMatchObject({
			code: "FORMAT_FAILED",
			cause,
		});
	});

	it("tells whether a key has a text in any of the locales", () => {
		const { onError, translate } = setup();

		expect(translate.has("a")).toBeTruthy();
		expect(translate.has("b")).toBeTruthy();
		expect(translate.has("group")).toBeFalsy();
		expect(translate.has("nope")).toBeFalsy();
		expect(onError).not.toHaveBeenCalled();
	});

	it("looks inside its group, and reports the whole key", () => {
		const { onError, translate } = setup(undefined, "group");

		expect(translate("c")).toBe("es:es {c}");
		expect(translate.has("c")).toBeTruthy();
		expect(translate.has("a")).toBeFalsy();
		expect(translate("x")).toBe("[ca group.x MISSING_MESSAGE]");
		expect(onError).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({
				message: expect.stringContaining("MISSING_MESSAGE: group.x"),
			}),
			{ key: "group.x", locale: "ca" },
		);
	});

	it("gives rich text, and falls back to one text on a problem", () => {
		const { translate } = setup(() => writer(String, () => ["rich"]));

		expect(translate.rich("a")).toStrictEqual(["rich"]);
		expect(translate.rich("nope")).toStrictEqual(["[ca nope MISSING_MESSAGE]"]);
	});
});
