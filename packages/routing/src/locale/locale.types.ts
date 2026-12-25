/**
 * What is read of a request. A `Request` has it.
 *
 * **Example** (In a place that has the headers, but no request)
 *
 * ```ts
 * const request: RoutingRequest = { url: "/about", headers: new Headers() };
 * ```
 */
export type RoutingRequest = {
	/** The full URL, or the path. */
	readonly url: string;
	readonly headers: { readonly get: (name: string) => string | null };
};

/**
 * A request that a server answers. A `Request` is one.
 *
 * **Example** (A reader who opens a page)
 *
 * ```ts
 * const request: IncomingRequest = {
 * 	url: "/about",
 * 	method: "GET",
 * 	headers: new Headers(),
 * };
 * ```
 */
export type IncomingRequest = RoutingRequest & {
	/** `GET` when a page is opened, and `POST` when a form is sent. */
	readonly method: string;
};

/**
 * A value, now or later.
 *
 * **Example** (A language from memory, and one from a database)
 *
 * ```ts
 * const now: Awaitable<string> = "fr";
 * const later: Awaitable<string> = Promise.resolve("fr");
 * ```
 *
 * @internal
 */
export type Awaitable<Value> = Value | Promise<Value>;

/**
 * A place that keeps the language a reader chose, such as a cookie.
 *
 * **Example** (The account of a reader)
 *
 * ```ts
 * const account: Persist = {
 * 	read: async (request) => (await getUser(request.headers))?.locale,
 * };
 * ```
 */
export type Persist = {
	/** Gives the locale that was saved. One that the app does not have is skipped. */
	readonly read: (request: RoutingRequest) => Awaitable<string | undefined>;
};

/**
 * A way to guess the language of a reader who has not chosen one, such as the settings of the browser.
 *
 * **Example** (The country, which some hosts send in a header)
 *
 * ```ts
 * const country: Infer = {
 * 	read: ({ headers }) =>
 * 		headers.get("x-country") === "BR" ? "pt-BR" : undefined,
 * };
 * ```
 */
export type Infer = {
	/** Gives the languages the reader wants, best first. The closest one of the app is used. */
	readonly read: (
		request: RoutingRequest,
	) => Awaitable<string | readonly string[] | undefined>;
};

/**
 * The language of a request, and what decided it.
 *
 * **Example** (Offering another language only when it was a guess)
 *
 * ```ts
 * function isGuess({ from }: FoundLocale): boolean {
 * 	return from === "infer";
 * }
 * ```
 *
 * @template Locale - Locales of the app
 */
export type FoundLocale<Locale extends string = string> = {
	readonly locale: Locale;
	/** The URL, a saved choice, a guess, or nothing, which gives the default language. */
	readonly from: "url" | "persist" | "infer" | "default";
};
