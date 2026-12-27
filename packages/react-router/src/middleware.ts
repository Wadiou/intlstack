import type { Routing } from "@intlstack/routing";
import {
	createContext,
	type MiddlewareFunction,
	type RouterContext,
} from "react-router";

/** React Router's static handler types the downstream result as unknown. */
type ServerMiddleware = (
	...args: Parameters<MiddlewareFunction>
) => Promise<Response | undefined>;

/** Routing selects a locale that the shared catalog can serve. */
type Options<Locale extends string, Tools> = {
	/** The same path as React Router's basename, for example "/shop". */
	readonly basename?: string;
	readonly routing: Routing<Locale>;
	readonly catalog: { readonly forLocale: (locale: NoInfer<Locale>) => Tools };
};

/**
 * Resolves the language once for each server request. Loaders and actions read
 * the same fixed translator and formatter from React Router's context.
 *
 * **Example** (In a root route)
 *
 * ```ts
 * const { middleware: localize, i18n } = createI18nMiddleware({ routing, catalog });
 * export const middleware = [localize];
 *
 * export function loader({ context }: Route.LoaderArgs) {
 *   const { t } = context.get(i18n);
 *   return { title: t("title") };
 * }
 * ```
 *
 * @param options - The app's routing and shared catalog
 * @returns The server middleware and its typed context key
 */
export function createI18nMiddleware<Locale extends string, Tools>(
	options: Options<Locale, Tools>,
): {
	readonly middleware: ServerMiddleware;
	readonly i18n: RouterContext<Awaited<Tools>>;
} {
	const { routing, catalog } = options;
	const basename = (options.basename ?? "").replace(/\/$/u, "");
	const i18n = createContext<Awaited<Tools>>();

	const middleware: ServerMiddleware = async (
		{ request, url, context },
		next,
	) => {
		// React Router has already matched the basename. Its normalized URL also
		// removes the .data suffix from loader requests in Framework Mode.
		const page = new URL(url);
		page.pathname = page.pathname.slice(basename.length) || "/";
		const { locale, redirect, cookies } = await routing.server.resolveRequest({
			url: page.href,
			method: request.method,
			headers: request.headers,
		});
		if (redirect) {
			const headers = new Headers({
				location: basename + redirect.replace(/^\/+/u, "/"),
				"cache-control": "no-store",
			});
			for (const cookie of cookies) headers.append("set-cookie", cookie);
			return new Response(null, { status: 307, headers });
		}

		context.set(i18n, await catalog.forLocale(locale));
		const response = await next();
		if (!(response instanceof Response)) return;
		if (cookies.length === 0) return response;

		// Responses returned by fetch can have immutable headers.
		const copy = new Response(response.body, response);
		for (const cookie of cookies) copy.headers.append("set-cookie", cookie);
		return copy;
	};

	return { middleware, i18n };
}
