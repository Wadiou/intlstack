import type { Config } from "intlstack";
import { attempt } from "intlstack/utils";

import type { Persist, PersistClient } from "./locale.types.ts";

/**
 * Keep writes ordered for each browser provider shared by this router's paths.
 * @param config - Reports provider failures
 * @returns Reads and writes that wait only for the same provider
 */
export function createClientPersistence<Locale extends string>(
	config: Config<Locale>,
) {
	const lastWriteByProvider = new WeakMap<PersistClient, Promise<unknown>>();

	const readAfterWrite = async (client: PersistClient) => {
		await lastWriteByProvider.get(client);
		return client.read();
	};

	const saveLocale = async (providers: readonly Persist[], locale: Locale) => {
		const outcomes = await Promise.all(
			providers.map(({ client }) => {
				if (!client) return true;
				// Only writes to the same provider need to wait for each other.
				const previousWrite = lastWriteByProvider.get(client);
				const write = attempt(config, "PERSIST_FAILED", async () => {
					await previousWrite;
					await client.write(locale);
					return true;
				});
				// If onError throws, reject this call but let the next write proceed.
				lastWriteByProvider.set(
					client,
					write.catch(() => false),
				);
				return write;
			}),
		);
		return outcomes.every(Boolean);
	};

	return { readAfterWrite, saveLocale };
}
