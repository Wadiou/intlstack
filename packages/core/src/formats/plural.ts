import type { SelectPlural } from "./formats.types.ts";

/**
 * Creates the function that chooses the plural case of a number in one locale.
 *
 * **Details**
 *
 * The rules are built when they are first needed, then kept. Where the runtime has no plural rules, the
 * answer is always `other`, because every plural has that case.
 *
 * **Example** (Counting and ordering in English)
 *
 * ```ts
 * const select = createPluralSelect("en");
 *
 * select(1, false); // => "one"
 * select(2, true); // => "two"
 * ```
 *
 * The first is the case of "1 item", the second of "2nd".
 *
 * @internal
 * @param locale - Locale whose plural rules are used
 * @returns The function that chooses the case
 */
export function createPluralSelect(locale: string): SelectPlural {
	const rules = new Map<boolean, Intl.PluralRules>();

	return (value, ordinal) => {
		if (typeof Intl === "undefined" || !("PluralRules" in Intl)) return "other";

		// "1 item" is cardinal, and "1st" is ordinal. Each has its own rules.
		let rule = rules.get(ordinal);

		// The first time: builds the rules, and keeps them.
		if (!rule) {
			rule = new Intl.PluralRules(locale, {
				type: ordinal ? "ordinal" : "cardinal",
			});
			rules.set(ordinal, rule);
		}

		// 1 => "one"
		return rule.select(value);
	};
}
