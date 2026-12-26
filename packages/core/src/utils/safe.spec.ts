import { describe, expect, it, vi } from "vitest";

import type { Behaviour } from "../config/config.types.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import { safe } from "./safe.ts";

const broken = () => {
	throw new Error("no");
};

/** Records the order of the calls. */
function setup() {
	const calls: string[] = [];
	const error = vi.fn<Behaviour["onError"]>(() => {
		calls.push("error");
	});
	const hooks = {
		before: () => {
			calls.push("before");
		},
		after: (result: string) => {
			calls.push(`after ${result}`);
		},
		error,
		finally: () => {
			calls.push("finally");
		},
	};
	const options = {
		name: "number",
		locale: "fr",
		run: () => "1,234.5",
		fallback: () => "1234.5",
		hooks,
	};
	return { calls, error, hooks, options };
}

describe(safe, () => {
	it("returns the result, and calls the hooks in order", () => {
		const { calls, options } = setup();

		expect(safe(options)).toBe("1,234.5");
		expect(calls).toStrictEqual(["before", "after 1,234.5", "finally"]);
	});

	it("returns the fallback when it throws, and calls the hooks in order", () => {
		const { calls, options } = setup();

		expect(safe({ ...options, run: broken })).toBe("1234.5");
		expect(calls).toStrictEqual(["before", "error", "finally"]);
	});

	it.each(["before", "after"])("handles an error in `%s` too", (hook) => {
		const { error, hooks, options } = setup();

		expect(safe({ ...options, hooks: { ...hooks, [hook]: broken } })).toBe(
			"1234.5",
		);
		expect(error).toHaveBeenCalledOnce();
	});

	it("only needs the `error` hook", () => {
		const { error, options } = setup();

		expect(safe({ ...options, hooks: { error } })).toBe("1,234.5");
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
