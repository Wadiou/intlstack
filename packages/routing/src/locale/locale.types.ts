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
 * A saved language on the server. Used when a reader opens a page.
 *
 * **Example** (The account of a reader)
 *
 * ```ts
 * const server: PersistServer = {
 * 	read: ({ request }) => getUserLocale(request),
 * 	write: (locale, { request }) => setUserLocale(request, locale),
 * };
 * ```
 */
export type PersistServer = {
	/** Gives the locale that was saved. One that the app does not have is skipped. */
	readonly read: (context: {
		readonly request: RoutingRequest;
	}) => Awaitable<string | undefined>;
	/** Saves a locale. `setCookie` adds a `Set-Cookie` header to the answer, for a place that is a cookie. */
	readonly write: (
		locale: string,
		context: {
			readonly request: RoutingRequest;
			readonly setCookie: (cookie: string) => void;
		},
	) => Awaitable<void>;
};

/**
 * A saved language in the browser. Used when a reader changes the language.
 *
 * **Example** (The storage of the browser)
 *
 * ```ts
 * const client: PersistClient = {
 * 	read: () => localStorage.getItem("locale") ?? undefined,
 * 	write: (locale) => localStorage.setItem("locale", locale),
 * };
 * ```
 */
export type PersistClient = {
	/** Gives the locale that was saved. One that the app does not have is skipped. */
	readonly read: () => Awaitable<string | undefined>;
	/** Saves a locale. */
	readonly write: (locale: string) => Awaitable<void>;
};

/**
 * A place that keeps the language a reader chose. `false` is for a side where it does not exist.
 *
 * **Example** (A place that is only on the server)
 *
 * ```ts
 * const place: Persist = {
 * 	server: { read: () => "fr", write: () => undefined },
 * 	client: false,
 * };
 * ```
 */
export type Persist = {
	readonly server: PersistServer | false;
	readonly client: PersistClient | false;
};

/**
 * A guess on the server. Used when a reader opens a page.
 *
 * **Example** (The country, which some hosts send in a header)
 *
 * ```ts
 * const server: InferServer = {
 * 	read: ({ request }) =>
 * 		request.headers.get("x-country") === "BR" ? "pt-BR" : undefined,
 * };
 * ```
 */
export type InferServer = {
	/** Gives the languages the reader wants, best first. The closest one of the app is used. */
	readonly read: (context: {
		readonly request: RoutingRequest;
	}) => Awaitable<string | readonly string[] | undefined>;
};

/**
 * A guess in the browser. Used by an app without a server.
 *
 * **Example** (The settings of the browser)
 *
 * ```ts
 * const client: InferClient = { read: () => navigator.languages };
 * ```
 */
export type InferClient = {
	/** Gives the languages the reader wants, best first. The closest one of the app is used. */
	readonly read: () => Awaitable<string | readonly string[] | undefined>;
};

/**
 * A way to guess the language of a reader who has not chosen one. `false` is for a side where it does not exist.
 *
 * It has no `write`, because a guess is never saved.
 *
 * **Example** (A guess that is only on the server)
 *
 * ```ts
 * const guess: Infer = { server: { read: () => "fr" }, client: false };
 * ```
 */
export type Infer = {
	readonly server: InferServer | false;
	readonly client: InferClient | false;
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
