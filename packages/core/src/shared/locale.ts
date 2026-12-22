/** The part of a config that decides which catalogs a locale can use. */
export type LocaleSettings<L extends string = string> = {
	readonly locales: readonly L[];
	readonly defaultLocale: L;
	readonly fallback: Readonly<Partial<Record<L, readonly L[]>>>;
};

/** Is `value` one of the configured locales? Exact, case-sensitive match. */
export function hasLocale<L extends string>(
	locales: readonly L[],
	value: unknown,
): value is L {
	const list: readonly unknown[] = locales;
	return list.includes(value);
}

/** `fr-Latn-CA` has the parent `fr-Latn`, whose parent is `fr`. */
function parentOf(locale: string): string | undefined {
	const end = locale.lastIndexOf("-");
	return end > 0 ? locale.slice(0, end) : undefined;
}

/**
 * The locales to try for `locale`, best first: the locale itself, its explicit fallbacks, its parent tags
 * (`fr-CA`, then `fr`), and last the default locale. Only configured locales are returned, each once.
 *
 * `locale` may be any string, for example one taken from a request.
 */
export function fallbackChain<L extends string>(
	settings: LocaleSettings<L>,
	locale: string,
): L[] {
	const queue = [locale];
	const seen = new Set(queue);

	// The loop also visits what it appends, so fallbacks of fallbacks are followed. `seen` stops cycles.
	for (const candidate of queue) {
		// `hasOwnProperty`, so that a requested locale like "constructor" reads nothing from the prototype.
		const explicit =
			hasLocale(settings.locales, candidate) &&
			Object.hasOwn(settings.fallback, candidate)
				? (settings.fallback[candidate] ?? [])
				: [];
		for (const next of [...explicit, parentOf(candidate)]) {
			if (next !== undefined && !seen.has(next)) {
				seen.add(next);
				queue.push(next);
			}
		}
	}

	seen.add(settings.defaultLocale);
	return [...seen].filter((entry): entry is L =>
		hasLocale(settings.locales, entry),
	);
}
