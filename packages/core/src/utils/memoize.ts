/**
 * Makes a function remember its results: each key is only made once.
 *
 * **Details**
 *
 * By default entries live as long as the returned function. Pass a WeakMap for object keys. When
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
 * @param results - Storage owned by this function
 * @param results.get - Look up a previous result
 * @param results.set - Keep the result of a successful call
 * @returns The same function, which remembers
 */
export function memoize<Key, Made>(
	create: (key: Key) => Made,
	results: {
		get: (key: Key) => Made | undefined;
		set: (key: Key, value: Made) => void;
	} = new Map<Key, Made>(),
): (key: Key) => Made {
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
