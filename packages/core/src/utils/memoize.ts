/**
 * Makes a function remember its results: each key is only made once.
 *
 * **Details**
 *
 * It never forgets, so only use keys that come from the app, such as its locales, and not from a request. When
 * `create` throws, nothing is kept, and the next call tries again.
 *
 * **Example** (Plural rules, which are slow to build)
 *
 * ```ts
 * const rulesOf = memoize((locale: string) => new Intl.PluralRules(locale));
 *
 * rulesOf("fr") === rulesOf("fr"); // => true
 * rulesOf("fr") === rulesOf("en"); // => false
 * ```
 *
 * @internal
 * @param create - Makes the result for a key
 * @returns The same function, which remembers
 */
export function memoize<Key, Made>(
	create: (key: Key) => Made,
): (key: Key) => Made {
	// "fr" => its plural rules
	const results = new Map<Key, Made>();

	return (key) => {
		let made = results.get(key);

		// The first time: makes it, and keeps it.
		if (made === undefined) {
			made = create(key);
			results.set(key, made);
		}

		return made;
	};
}
