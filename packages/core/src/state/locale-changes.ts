import type { MessageStore } from "../messages/catalogs/message-store.ts";

/**
 * Coordinate language switches and bundle downloads for a single instance.
 * Shared downloads keep running when a reader changes their mind.
 *
 * @param activeChain - The displayed locale and its fallbacks, or undefined during a switch
 * @returns The transition controls for this instance
 */
export function createLocaleChanges<Locale extends string>(
	activeChain: () => readonly Locale[] | undefined,
) {
	let revision = 0;
	const waiting = new Set<(value?: unknown) => void>();

	// Subscribe before calling the loader because it can trigger another switch.
	const wait = (
		store: MessageStore<Locale>,
		chain: readonly Locale[] | undefined,
	) =>
		// oxlint-disable-next-line promise/avoid-new -- either a switch or the download can end this wait
		new Promise<unknown>((resolve, reject) => {
			waiting.add(resolve);
			if (chain) {
				store
					.load(chain)
					.finally(() => waiting.delete(resolve))
					.then(resolve)
					.catch(reject);
			}
		});

	return {
		advance() {
			revision += 1;
			for (const wake of waiting) wake();
			waiting.clear();
			const request = revision;
			return () => request === revision;
		},
		async whenReady(store: MessageStore<Locale>, publish: () => void) {
			// Recheck after every await. A cancelled download may never finish.
			while (true) {
				const chain = activeChain();
				// Publish in the same turn so another switch cannot slip between the check and the update.
				if (chain && store.has(chain)) return publish();
				await wait(store, chain);
			}
		},
	};
}
