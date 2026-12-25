import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../config/config.types.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { formatSafely } from "./format-safely.ts";

/** Wraps a format that fails, and records what is reported. */
function setup(problem: unknown) {
	const onError = vi.fn<Behaviour["onError"]>();
	const format = formatSafely<number>(
		() => {
			throw problem;
		},
		{ kind: "number", locale: "fr", onError },
	);
	return { format, onError };
}

describe(formatSafely, () => {
	it("passes the value and the style on", () => {
		const onError = vi.fn<Behaviour["onError"]>();
		const format = formatSafely<number>((value, style) => `${value} ${style}`, {
			kind: "number",
			locale: "fr",
			onError,
		});

		expect(format(1, "money")).toBe("1 money");
		expect(onError).not.toHaveBeenCalled();
	});

	it("reports a problem and shows the plain value", () => {
		const problem = new IntlstackError("UNKNOWN_FORMAT", { detail: "x" });
		const { format, onError } = setup(problem);

		expect(format(5)).toBe("5");
		expect(onError).toHaveBeenCalledExactlyOnceWith(problem, {
			key: undefined,
			locale: "fr",
		});
	});

	it("can show something better than the plain value", () => {
		const format = formatSafely<readonly string[]>(
			() => {
				throw new Error("no");
			},
			{ kind: "list", locale: "fr", onError: vi.fn<Behaviour["onError"]>() },
			(items) => items.join(", "),
		);

		expect(format(["a", "b"])).toBe("a, b");
	});

	it("wraps an error that is not ours", () => {
		const cause = new RangeError("bad currency");
		const { format, onError } = setup(cause);
		format(5);

		expect(onError.mock.calls[0]?.[0]).toMatchObject({
			message: "FORMAT_FAILED: number",
			cause,
		});
	});
});
