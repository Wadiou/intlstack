import { asIntlstackError } from "../core/errors/as-intlstack-error.ts";
import type { IntlstackError } from "../core/errors/intlstack-error.ts";

/**
 * What `safe` calls around the work. Only `error` is required.
 *
 * **Example** (Log each step)
 *
 * ```ts
 * const hooks: SafeHooks<string> = {
 * 	before: () => console.log("start"),
 * 	after: (result) => console.log(result),
 * 	error: (error) => console.error(error),
 * 	finally: () => console.log("end"),
 * };
 * ```
 *
 * @internal
 */
export type SafeHooks<Result> = {
	/** Called before `run`. */
	readonly before?: () => void;
	/** Called with the result, when `run` worked. */
	readonly after?: (result: Result) => void;
	/** Called when something throws, such as the `onError` of the app. */
	readonly error: (
		error: IntlstackError,
		context: { readonly key: string | undefined; readonly locale: string },
	) => void;
	/** Called at the end, whether it worked or not. */
	readonly finally?: () => void;
};

/**
 * What to run, what to show when it fails, and the hooks around it.
 *
 * **Example** (A number that a French reader sees)
 *
 * ```ts
 * const options: SafeOptions<string> = {
 * 	name: "number",
 * 	locale: "fr",
 * 	run: () => format(1234.5),
 * 	fallback: () => "1234.5",
 * 	hooks: { error: (error) => console.error(error) },
 * };
 * ```
 *
 * @internal
 */
export type SafeOptions<Result> = {
	/** What failed, for the error message: `number` gives "FORMAT_FAILED: number (…)". */
	readonly name: string;
	/** The locale of the reader. */
	readonly locale: string;
	/** The key of the message, if there is one. */
	readonly key?: string;
	/** The work, which can throw. */
	readonly run: () => Result;
	/** Gives the result when something throws. */
	readonly fallback: (error: IntlstackError) => Result;
	/** What to call around the work. */
	readonly hooks: SafeHooks<Result>;
};

/**
 * Runs something that can throw, and returns the fallback when it does.
 *
 * **Details**
 *
 * When it works: `before`, `run`, `after`, `finally`. When it throws: `before`, `run`, `error`, `fallback`, `finally`.
 * An error in `before` or `after` is handled like one in `run`.
 *
 * **Example** (A number, and a style that does not exist)
 *
 * ```ts
 * const format = createNumberFormat("en");
 * const options = {
 * 	name: "number",
 * 	locale: "en",
 * 	fallback: () => "1234.5",
 * 	hooks: { error: console.error },
 * };
 *
 * safe({ ...options, run: () => format(1234.5) }); // => "1,234.5"
 * safe({ ...options, run: () => format(1234.5, "mony") }); // => "1234.5", and the error is logged
 * ```
 *
 * @internal
 * @param options - The work, the fallback and the hooks
 * @returns The result of `run`, or the fallback
 */
export function safe<Result>(options: SafeOptions<Result>): Result {
	const { fallback, hooks, key, locale, name, run } = options;
	const { finally: end } = hooks;

	try {
		hooks.before?.();

		const result = run();
		hooks.after?.(result);

		return result;
	} catch (error_) {
		// An error of `Intl` becomes one of ours, with the first one as its `cause`.
		const error = asIntlstackError(error_, name);
		hooks.error(error, { key, locale });

		return fallback(error);
	} finally {
		end?.();
	}
}
