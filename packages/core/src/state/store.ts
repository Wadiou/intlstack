/**
 * A value that tells its listeners when it changes.
 *
 * **Example** (A counter)
 *
 * ```ts
 * const count: Store<number> = createStore(0);
 * ```
 *
 * @internal
 */
export type Store<Value> = {
	/** The current value. */
	readonly get: () => Value;
	/** Replaces the value, then calls every listener. */
	readonly set: (value: Value) => void;
	/** Adds a listener. Returns the function that removes it. */
	readonly subscribe: (listener: () => void) => () => void;
};

/**
 * Creates a {@link Store}.
 *
 * **Example** (A listener, until it is removed)
 *
 * ```ts
 * const locale = createStore("en");
 * const stop = locale.subscribe(() => console.log(locale.get()));
 *
 * locale.set("fr"); // logs "fr"
 * stop();
 * locale.set("en"); // logs nothing
 * ```
 *
 * @internal
 * @param initial - The first value
 * @returns The store
 */
export function createStore<Value>(initial: Value): Store<Value> {
	let value = initial;

	// A `Set` keeps the same function only once, so each listener gets its own object.
	const listeners = new Set<{ readonly listener: () => void }>();

	return {
		get: () => value,

		set: (next) => {
			// First the new value, so a listener that calls `get` reads it.
			value = next;

			for (const { listener } of listeners) listener();
		},

		subscribe: (listener) => {
			const entry = { listener };
			listeners.add(entry);

			// Calling this removes only this listener.
			return () => {
				listeners.delete(entry);
			};
		},
	};
}
