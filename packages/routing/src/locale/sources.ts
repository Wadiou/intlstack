import type {
	Awaitable,
	Infer,
	Persist,
	PersistClient,
	RoutingRequest,
} from "./locale.types.ts";

/**
 * What to ask for the language when the URL has none.
 *
 * **Example** (A reader who saved French, on a browser in English)
 *
 * ```ts
 * const sources: Sources = { persist: [() => "fr"], infer: [() => ["en"]] };
 * ```
 *
 * @internal
 */
export type Sources = {
	/** Each gives a saved language. */
	readonly persist: readonly (() => Awaitable<string | undefined>)[];
	/** Each gives the languages of a guess, best first. */
	readonly infer: readonly (() => Awaitable<
		string | readonly string[] | undefined
	>)[];
};

/** The places of an app. */
type Places = {
	readonly persist: readonly Persist[];
	readonly infer: readonly Infer[];
};

/**
 * Gives what to ask on a server. Places that are only in the browser are left out.
 *
 * **Example** (A cookie)
 *
 * ```ts
 * const headers = new Headers({ cookie: "LOCALE=fr" });
 * const places = { persist: [localStorage(), cookie()], infer: [] };
 * const { persist } = serverSources(places, { url: "/", method: "GET", headers });
 *
 * persist.length; // => 1
 * persist[0]?.(); // => "fr"
 * ```
 *
 * @internal
 * @param places - The places of the app
 * @param places.persist - Where a choice is saved
 * @param places.infer - How one is guessed
 * @param request - The request they read
 * @returns What to ask, in order
 */
export function serverSources(
	{ persist, infer }: Places,
	request: RoutingRequest,
): Sources {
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
 * Gives what to ask in a browser. Places that are only on a server are left out.
 *
 * **Example** (The settings of the browser)
 *
 * ```ts
 * const { infer } = clientSources({ persist: [], infer: [acceptLanguage()] });
 *
 * infer.length; // => 1
 * ```
 *
 * @internal
 * @param places - The places of the app
 * @param places.persist - Where a choice is saved
 * @param places.infer - How one is guessed
 * @param read - Wait for outstanding writes when resolving a navigation
 * @returns What to ask, in order
 */
export function clientSources(
	{ persist, infer }: Places,
	read: (client: PersistClient) => Awaitable<string | undefined> = (client) =>
		client.read(),
): Sources {
	return {
		persist: persist.flatMap(({ client }) =>
			client === false ? [] : [() => read(client)],
		),
		infer: infer.flatMap(({ client }) =>
			client === false ? [] : [() => client.read()],
		),
	};
}
