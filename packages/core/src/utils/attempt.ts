import type { ErrorCode } from "../core/errors/errors.types.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";
import type { SafeHooks } from "./safe.ts";

/**
 * Tries something that can fail, such as asking a database. For people who write an adapter.
 *
 * When it fails, the `onError` of the app is told, and the answer is undefined. So the page is still shown.
 *
 * **Example** (A database that is down)
 *
 * ```ts
 * const config = defineConfig({
 * 	locales: ["en", "fr"],
 * 	defaultLocale: "en",
 * 	onError: (error) => console.warn(error.code), // LOAD_FAILED
 * });
 *
 * await attempt(config, "LOAD_FAILED", () => "fr"); // => "fr"
 * await attempt(config, "LOAD_FAILED", () => Promise.reject(new Error("Down"))); // => undefined
 * ```
 *
 * @param config - Config of the app
 * @param config.defaultLocale - Named in the error
 * @param config.onError - Called when it fails
 * @param code - The code of the error, when it fails
 * @param work - What to try
 * @returns Its answer, or undefined when it failed
 */
export async function attempt<Answer>(
	config: {
		readonly defaultLocale: string;
		readonly onError: SafeHooks<unknown>["error"];
	},
	code: ErrorCode,
	work: () => Answer | Promise<Answer>,
): Promise<Answer | undefined> {
	try {
		return await work();
	} catch (error) {
		// The first error is kept as `cause`, so the app can see what really happened.
		const problem = new IntlstackError(code, { cause: error });

		config.onError(problem, { key: undefined, locale: config.defaultLocale });

		return undefined;
	}
}
