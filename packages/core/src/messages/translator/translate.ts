import type { Behaviour, ProblemContext } from "../../config/config.types.ts";
import { IntlstackError } from "../../core/errors/intlstack-error.ts";
import { findMessage } from "../catalogs/find-message.ts";
import type { Values } from "../formatting/formatting.types.ts";
import type { LoadedMessages, Translate } from "./translator.types.ts";

/** Writes the text of a message, with its values, in one locale. */
export type WriteMessage = (message: string, values: Values) => string;

/** What the translate function works with. */
type TranslateParts<L extends string> = Pick<
	Behaviour,
	"onError" | "onMissing"
> & {
	/** Locale of the reader, which is named in reports. */
	readonly locale: string;
	/** Locales to look in, best first. */
	readonly chain: readonly L[];
	/** The messages of the app. A locale can be absent. */
	readonly messages: LoadedMessages<L>;
	/** Gives the writer of a locale. */
	readonly formatOf: (locale: L) => WriteMessage;
};

/**
 * Creates the function that gives the text of a key.
 *
 * **Details**
 *
 * The text comes from the first locale that has it, and is written with the plurals, numbers and dates of
 * that same locale. A problem never throws: it goes to `onError`, and `onMissing` gives the text to show.
 *
 * @internal
 * @param parts - What it works with
 * @returns The function
 */
export function createTranslate<L extends string>(
	parts: TranslateParts<L>,
): Translate {
	const { locale, chain, messages, formatOf, onError, onMissing } = parts;

	const report = (key: string, error: IntlstackError): string => {
		const context: ProblemContext = { key, locale };
		onError(error, context);
		return onMissing({ ...context, error });
	};

	return (key, values = {}) => {
		for (const candidate of chain) {
			const known: LoadedMessages<L>[L] = messages[candidate];
			const message = known && findMessage(known, key);
			if (message !== undefined) {
				try {
					return formatOf(candidate)(message, values);
				} catch (error) {
					return report(
						key,
						error instanceof IntlstackError
							? error
							: new IntlstackError("FORMAT_FAILED", {
									detail: key,
									cause: error,
								}),
					);
				}
			}
		}
		return report(key, new IntlstackError("MISSING_MESSAGE", { detail: key }));
	};
}
