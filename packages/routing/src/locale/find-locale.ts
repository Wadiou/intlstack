import type { Config } from "intlstack";
import { hasLocale } from "intlstack";
import { attempt } from "intlstack/utils";

import type { createClientPersistence } from "./client-persistence.ts";
import type {
	FirstVisit,
	FoundLocale,
	Infer,
	Persist,
	RoutingRequest,
} from "./locale.types.ts";

/** Settings selected for one canonical path. */
export type LocaleSettings<Locale extends string> = {
	readonly config: Config<Locale>;
	readonly closestLocale: (candidates: readonly string[]) => Locale | undefined;
	readonly firstVisit: FirstVisit;
	readonly persist: readonly Persist[];
	readonly infer: readonly Infer[];
};

/** Read-only browser lookups skip the write queue. Server lookups only see their own request. */
type LookupContext =
	| { request: RoutingRequest }
	| Pick<ReturnType<typeof createClientPersistence>, "readAfterWrite">;

/**
 * Stop at the first usable choice in URL, persistence, inference and default order.
 * @param settings - Providers and first-visit policy for this path
 * @param urlLocale - Language selected by the URL
 * @param context - Request on the server or ordered persistence during a browser navigation
 * @returns The active language and any suggestion for a first visit
 */
export async function findLocale<Locale extends string>(
	settings: LocaleSettings<Locale>,
	urlLocale?: Locale,
	context?: LookupContext,
): Promise<FoundLocale<Locale>> {
	const { config, closestLocale, firstVisit } = settings;
	const { defaultLocale } = config;

	// An explicit URL locale wins without consulting storage or browser preferences.
	if (urlLocale !== undefined)
		return { locale: urlLocale, from: "url", suggested: undefined };

	const read = (provider: Persist | Infer) => {
		if (context && "request" in context) {
			const { server } = provider;
			return server ? server.read(context) : undefined;
		}

		const { client } = provider;
		if (!client) return;
		return context ? context.readAfterWrite(client) : client.read();
	};

	// Continue past stale preferences, including locales removed from the app.
	for (const provider of settings.persist) {
		const savedLocale = await attempt(config, "PERSIST_FAILED", () =>
			read(provider),
		);
		if (hasLocale(config.locales, savedLocale))
			return { locale: savedLocale, from: "persist", suggested: undefined };
	}

	for (const provider of settings.infer) {
		const preference = await attempt(config, "INFER_FAILED", () =>
			read(provider),
		);
		const candidates =
			typeof preference === "string" ? [preference] : (preference ?? []);
		const locale = closestLocale(candidates);
		if (locale === undefined) continue;
		// A suggestion leaves the default locale active until the reader accepts.
		return firstVisit === "suggest" && locale !== defaultLocale
			? { locale: defaultLocale, from: "default", suggested: locale }
			: { locale, from: "infer", suggested: undefined };
	}

	return { locale: defaultLocale, from: "default", suggested: undefined };
}
