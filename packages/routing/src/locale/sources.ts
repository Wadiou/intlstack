import type {
	Awaitable,
	Infer,
	Persist,
	PersistClient,
	RoutingRequest,
} from "./locale.types.ts";

/**
 * Locale readers in priority order for a browser or one request.
 *
 * **Example** (A reader who saved French, on a browser in English)
 *
 * ```ts
 * const sources: LocaleSources = { persist: [() => "fr"], infer: [() => ["en"]] };
 * ```
 *
 * @internal
 */
export type LocaleSources = {
	/** Each gives a saved language. */
	readonly persist: readonly (() => Awaitable<string | undefined>)[];
	/** Each gives the languages of a guess, best first. */
	readonly infer: readonly (() => Awaitable<
		string | readonly string[] | undefined
	>)[];
};

/** Providers selected by the routing rules for the current path. */
type LocaleProviders = {
	readonly persist: readonly Persist[];
	readonly infer: readonly Infer[];
};

/**
 * Bind server providers to this request. Skip providers that only run in the browser.
 *
 * **Example** (A cookie)
 *
 * ```ts
 * const headers = new Headers({ cookie: "LOCALE=fr" });
 * const providers = { persist: [localStorage(), cookie()], infer: [] };
 * const { persist } = createServerSources(providers, { url: "/", method: "GET", headers });
 *
 * persist.length; // => 1
 * persist[0]?.(); // => "fr"
 * ```
 *
 * @internal
 * @param providers - Providers for the matched path
 * @param providers.persist - Where a choice is saved
 * @param providers.infer - How one is guessed
 * @param request - The request they read
 * @returns What to ask, in order
 */
export function createServerSources(
	{ persist, infer }: LocaleProviders,
	request: RoutingRequest,
): LocaleSources {
	return {
		// [localStorage(), cookie()] becomes one function, which reads the cookie.
		persist: persist.flatMap(({ server }) =>
			server === false ? [] : [() => server.read({ request })],
		),
		infer: infer.flatMap(({ server }) =>
			server === false ? [] : [() => server.read({ request })],
		),
	};
}

/**
 * Build the browser readers for one lookup. Skip providers that only run on the server.
 *
 * **Example** (The settings of the browser)
 *
 * ```ts
 * const { infer } = createClientSources({ persist: [], infer: [acceptLanguage()] });
 *
 * infer.length; // => 1
 * ```
 *
 * @internal
 * @param providers - Providers for the matched path
 * @param providers.persist - Where a choice is saved
 * @param providers.infer - How one is guessed
 * @param readPreference - Navigation waits for pending writes. A lookup reads immediately.
 * @returns What to ask, in order
 */
export function createClientSources(
	{ persist, infer }: LocaleProviders,
	readPreference: (client: PersistClient) => Awaitable<string | undefined> = (
		client,
	) => client.read(),
): LocaleSources {
	return {
		persist: persist.flatMap(({ client }) =>
			client === false ? [] : [() => readPreference(client)],
		),
		infer: infer.flatMap(({ client }) =>
			client === false ? [] : [() => client.read()],
		),
	};
}
