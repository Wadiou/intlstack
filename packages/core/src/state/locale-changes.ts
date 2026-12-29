/**
 * Track locale transitions separately from updates to the rendered messages.
 * A switch supersedes earlier downloads and wakes anyone waiting for a stable locale.
 *
 * @returns Advance the locale or wait for the current transition to end
 */
export function createLocaleChanges() {
	let waiting = new Set<(value?: unknown) => void>();

	return {
		advance() {
			for (const wake of waiting) wake();
			waiting = new Set();
			const current = waiting;

			return () => current === waiting;
		},
		// Register before starting work, in case a loader itself changes locale.
		wait(load?: () => Promise<unknown>): Promise<unknown> {
			// oxlint-disable-next-line promise/avoid-new -- a locale change can finish the wait before the loader
			return new Promise<unknown>((resolve, reject) => {
				const current = waiting.add(resolve);
				if (load) {
					load()
						.finally(() => current.delete(resolve))
						.then(resolve)
						.catch(reject);
				}
			});
		},
	};
}
