import { findMessage, ownEntry } from "./find-message.ts";
import type { Messages } from "./messages.types.ts";
import type { LoadedMessages } from "./sources.types.ts";

/**
 * Fill gaps without copying already complete groups or mutating a catalog.
 * @param active - Higher-priority messages
 * @param fallback - The next language's messages
 * @param root - Higher-priority tree for dotted lookups across groups
 * @param prefix - Path to the current group
 * @returns A tree for reading raw messages only
 */
function fillMissing(
	active: Messages | undefined,
	fallback?: Messages,
	root = active,
	prefix = "",
): Messages {
	if (!fallback || !root) return active ?? fallback ?? {};
	const additions: [string, Messages | string][] = [];
	const base = active ?? fallback;
	for (const [key, value] of Object.entries(fallback)) {
		const current = active && ownEntry(active, key);
		if (typeof current === "string") continue;
		const path = prefix + key;
		// A literal "cart.title" may already supply a nested fallback, or vice versa.
		const next =
			typeof value === "object"
				? fillMissing(current, value, root, `${path}.`)
				: (current ?? findMessage(root, path) ?? value);
		if (next !== (active ? current : value)) additions.push([key, next]);
	}

	return additions.length
		? { ...base, ...Object.fromEntries(additions) }
		: base;
}

/**
 * Resolve a raw tree only when requested. Translation still needs each text's source locale for plurals.
 * @param loaded - Messages captured at publication
 * @param chain - Locales in lookup order
 * @returns The combined tree with higher priority messages preserved
 */
export function resolveMessages<Locale extends string>(
	loaded: LoadedMessages<Locale>,
	chain: readonly Locale[],
): Messages {
	let tree: Messages | undefined;
	for (const locale of chain) tree = fillMissing(tree, loaded[locale]);
	return tree ?? {};
}
