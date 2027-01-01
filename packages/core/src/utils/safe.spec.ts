import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../config/config.types.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { safe } from "./safe.ts";

const broken = () => {
	throw new Error("no");
};

function setup() {
	const error = vi.fn<Behaviour["onError"]>();
	const options = {
		name: "number",
		locale: "fr",
		run: () => "1,234.5",
		fallback: () => "1234.5",
		onError: error,
	};
	return { error, options };
}

describe(safe, () => {
	it("leaves the error handler and fallback alone on success", () => {
		const { error, options } = setup();
		expect(safe({ ...options, fallback: broken })).toBe("1,234.5");
		expect(error).not.toHaveBeenCalled();
	});

	it("reports the original failure before returning a fallback", () => {
		const { error, options } = setup();
		const fallback = vi.fn<(error: IntlstackError) => string>(options.fallback);
		expect(safe({ ...options, run: broken, fallback })).toBe("1234.5");
		expect(error).toHaveBeenCalledBefore(fallback);
		expect(fallback).toHaveBeenCalledWith(error.mock.calls[0]?.[0]);
	});

	it("propagates a throwing error handler without retrying", () => {
		const { options } = setup();
		const onError = vi.fn<Behaviour["onError"]>(broken);
		expect(() => safe({ ...options, run: broken, onError })).toThrow("no");
		expect(onError).toHaveBeenCalledOnce();
	});

	it("does not report a failure in the fallback twice", () => {
		const { error, options } = setup();
		expect(() => safe({ ...options, run: broken, fallback: broken })).toThrow(
			"no",
		);
		expect(error).toHaveBeenCalledOnce();
	});

	it("reports the error, with the key and the locale", () => {
		const { error, options } = setup();
		const problem = new IntlstackError("UNKNOWN_FORMAT", { detail: "mony" });
		const run = () => {
			throw problem;
		};

		safe({ ...options, key: "cart.title", run });

		expect(error).toHaveBeenCalledExactlyOnceWith(problem, {
			key: "cart.title",
			locale: "fr",
		});
	});

	it("turns another error into one of ours, with the first one as its cause", () => {
		const { error, options } = setup();
		const cause = new RangeError("bad currency");
		const run = () => {
			throw cause;
		};

		safe({ ...options, run });

		expect(error.mock.calls[0]?.[0]).toMatchObject({
			message: expect.stringContaining("FORMAT_FAILED: number"),
			cause,
		});
	});
});
