// Routing
export { defineRouting } from "./routing/define-routing.ts";
export type {
	DelocalizedUrl,
	Override,
	PrefixMode,
	Routing,
	RoutingSettings,
} from "./routing/routing.types.ts";
export type { Paths } from "./urls/paths.ts";

// Places that save or guess the locale
export { acceptLanguage } from "./locale/accept-language.ts";
export { cookie } from "./locale/cookie.ts";
export type { CookieSettings } from "./locale/cookie.ts";
export { custom } from "./locale/custom.ts";
export { localStorage } from "./locale/local-storage.ts";
export type { LocalStorageSettings } from "./locale/local-storage.ts";
export type {
	Infer,
	InferClient,
	InferServer,
	Persist,
	PersistClient,
	PersistServer,
} from "./locale/locale.types.ts";

// Results
export type {
	FirstVisit,
	FoundLocale,
	RoutingRequest,
} from "./locale/locale.types.ts";
export type { ResolvedRequest } from "./request/resolve-request.ts";
export type { ResolvedUrl } from "./request/resolve-url.ts";
