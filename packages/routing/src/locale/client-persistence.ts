import type { Config } from "intlstack";
import { attempt } from "intlstack/utils";

import type { InferClient, Persist, PersistClient } from "./locale.types.ts";

/**
 * Keep writes ordered for each browser provider shared by this router's paths.
 * @param config - Reports provider failures
 * @returns Reads and writes that wait only for the same provider
 */
export function createClientPersistence<Locale extends string>(
	config: Config<Locale>,
) {
	const lastWriteByProvider = new WeakMap<InferClient, Promise<unknown>>();

	const readAfterWrite = async (client: InferClient) => {
		const pending = lastWriteByProvider.get(client);
		if (pending) await pending;
		return client.read();
	};

	const queueWrite = (client: PersistClient, locale: Locale) => {
		const previous = lastWriteByProvider.get(client);
		const write = attempt(config, "PERSIST_FAILED", async () => {
			// Defer the first write too, so reentrant calls see it in the queue.
			await previous;
			await client.write(locale);
			return true;
		});
		// A throwing error hook rejects this call without blocking later writes.
		lastWriteByProvider.set(
			client,
			write.catch(() => false),
		);
		return write;
	};

	const saveLocale = async (providers: readonly Persist[], locale: Locale) => {
		const writes = providers.map(({ client }) =>
			client ? queueWrite(client, locale) : true,
		);
		const outcomes = await Promise.all(writes);
		return outcomes.every(Boolean);
	};

	return { readAfterWrite, saveLocale };
}
