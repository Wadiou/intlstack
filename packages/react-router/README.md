# @intlstack/react-router

Translate React Router 7 Framework Mode apps with server rendering, prerendering,
or a browser-only [SPA](#deploy-without-a-server). This package includes the
Intlstack translation hooks and routing helpers.

## Install

Use Node.js 22 or later, React 19 and React Router 7.18.7 or a later 7.x release.

```sh
npm install @intlstack/react-router
```

## Set up server rendering

Enable middleware in `react-router.config.ts`.

```ts
import type { Config } from "@react-router/dev/config";

export default { ssr: true, future: { v8_middleware: true } } satisfies Config;
```

React Router matches routes before middleware runs. In `app/routes.ts`, give
each translated route an optional locale segment so both `/about` and
`/fr/about` reach the same page.

```ts
import { route, type RouteConfig } from "@react-router/dev/routes";

export default [
	route(":locale?", "home.tsx"),
	route(":locale?/about", "about.tsx"),
] satisfies RouteConfig;
```

In `app/routing.ts`, share the configuration between the server and the browser.

```ts
import { defineConfig, defineRouting } from "@intlstack/react-router";

export const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
export const routing = defineRouting({ config });
```

For translated paths or custom prefixes, register each localized URL in
`app/routes.ts`. For example, with `prefixes: { fr: "france" }` and
`pathnames: { "/about": { fr: "/a-propos" } }`, the following routes match
`/about` and `/france/a-propos`. Give each route a unique ID when reusing a
module. The root loader can read the locale from context and skip the
`params.locale` check below because the routes already limit the allowed URLs.

```ts
import { route, type RouteConfig } from "@react-router/dev/routes";
import { config, routing } from "./routing";

export default config.locales.flatMap((locale) => [
	route(routing.localizeUrl("/", locale), "home.tsx", { id: `home-${locale}` }),
	route(routing.localizeUrl("/about", locale), "about.tsx", { id: `about-${locale}` }),
]) satisfies RouteConfig;
```

In `app/i18n.server.ts`, create the catalog and the context key once. Requests share
message downloads. Each request gets its own translator and formatter.

```ts
import { createCatalog, createI18nMiddleware } from "@intlstack/react-router";
import { config, routing } from "./routing";

const catalog = createCatalog({
	config,
	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
});

export const { middleware: localize, i18n } = createI18nMiddleware({ routing, catalog });
```

If your React Router app uses a basename, pass the same value to the middleware.
For example, `createI18nMiddleware({ catalog, routing, basename: "/shop" })`
reads French from `/shop/fr/about` and keeps `/shop` in redirects.

### Share a catalog across route loaders

For a group of routes that use the same features, pass a composed catalog to the middleware.

```ts
const catalog = createCatalog({ config, bundles: { common, checkout } });
export const { middleware: localize, i18n } = createI18nMiddleware({ routing, catalog });
```

The loader can call `context.get(i18n).t("checkout.pay")`. The root loader below sends both namespaces to the
browser. Read them with `useTranslations("common")` and `useTranslations("checkout")`. Every request through
this middleware loads both bundles. For server-only text on one route, keep its catalog in that route's loader
and call `await checkout.forLocale(context.get(i18n).locale)` there.

## Hydrate the root route

In `app/root.tsx`, send the locale and its messages to the browser. Both the initial
HTML and the hydrated page use the same loader data. Keep the root loader enabled
when navigating between languages.

```tsx
import { createI18n, hasLocale, I18nProvider } from "@intlstack/react-router";
import { useMemo } from "react";
import { Outlet } from "react-router";
import type { Route } from "./+types/root";
import { i18n, localize } from "./i18n.server";
import { config, routing } from "./routing";

export const middleware = [localize];

export function loader({ context, params }: Route.LoaderArgs) {
	if (params.locale && !hasLocale(config.locales, params.locale)) {
		throw new Response("Not found", { status: 404 });
	}

	const { locale, messages } = context.get(i18n);
	return { locale, messages };
}

function createPage(data: ReturnType<typeof loader>) {
	return createI18n({ config, ...data });
}

declare module "@intlstack/react-router" {
	interface Register {
		i18n: ReturnType<typeof createPage>;
	}
}

export default function App({ loaderData }: Route.ComponentProps) {
	const page = useMemo(() => createPage(loaderData), [loaderData]);
	return (
		<I18nProvider routing={routing} i18n={page}>
			<Outlet />
		</I18nProvider>
	);
}
```

Keep the document shell and `<Scripts />` in your root layout. Set `lang` and
`dir` from the loader locale, as in the [complete root route](https://github.com/Wadiou/intlstack/blob/main/examples/react-router/app/root.tsx).

In `app/about.tsx`, read the same language from the request context. Actions
can use `context.get(i18n)` in the same way.

```tsx
import type { Route } from "./+types/about";
import { i18n } from "./i18n.server";

export function loader({ context }: Route.LoaderArgs) {
	const { t } = context.get(i18n);
	return { title: t("title") };
}

export default function About({ loaderData }: Route.ComponentProps) {
	return <h1>{loaderData.title}</h1>;
}
```

In `app/home.tsx`, use the translation hooks for a heading and a language button.

```tsx
import { useLocale, useTranslations } from "@intlstack/react-router";

export default function Home() {
	const { locale, pending, setLocale } = useLocale();
	const target = locale === "en" ? "fr" : "en";
	const t = useTranslations();
	return (
		<>
			<h1>{t("title")}</h1>
			<button
				type="button"
				aria-busy={pending === target}
				onClick={() => setLocale(target).catch(console.error)}
			>
				{locale === "en" ? "Français" : "English"}
			</button>
		</>
	);
}
```

Calling `setLocale("fr")` saves French and replaces the current URL with the French URL.
When the URL stays the same, React Router revalidates the loaders instead.
The promise waits for navigation or revalidation. If the router rejects it, the button clears its busy state.

## Keep the current locale when navigating

Import `Link`, `NavLink` and `useNavigate` from the adapter. Write paths without a
locale or basename. On a French page, `/cart` becomes `/fr/cart`. React Router
continues to resolve relative destinations such as `..` and `?page=2`.

```tsx
import { Link, NavLink, useNavigate } from "@intlstack/react-router";

function Menu() {
	const navigate = useNavigate();

	return (
		<nav>
			<NavLink to="/">Home</NavLink>
			<Link to="/cart">Cart</Link>
			<button type="button" onClick={() => navigate("/checkout")}>Checkout</button>
		</nav>
	);
}
```

Use `setLocale` from `useLocale()` to change languages. A localized link keeps
the current language even when its destination already has a locale prefix.

## Run the example

From the workspace root, run `pnpm example:react-router` and open
[the shop](http://localhost:5187/france/a-propos). Add an item, then switch to Arabic.
The cart keeps its count while the page changes language and direction.
The [example](https://github.com/Wadiou/intlstack/tree/main/examples/react-router) uses a root loader for hydration and a
child loader for the translated opening date.

## Deploy without a server

| Mode | Run from the workspace root | What to deploy |
| --- | --- | --- |
| SPA | `pnpm example:react-router-spa` | `examples/react-router-spa/build/client` |
| Prerendered | `pnpm example:react-router-static` | `examples/react-router/build/static/client` |

The [SPA](https://github.com/Wadiou/intlstack/tree/main/examples/react-router-spa) uses a root `clientLoader` to resolve the
URL and saved language in the browser. It waits for lazy translations before
rendering the page. Configure the SPA host to serve
`index.html` for page URLs such as `/fr/about`.

The prerendered site runs the existing server loaders at build time for each
language. The example's root `shouldRevalidate` reloads the locale and messages
when the path changes, so shared components switch languages with the child route.
Serve `/france/a-propos/index.html` at `/france/a-propos` and keep the generated
`.data` files for client navigation. A direct visit to `/about` always serves
the English page because the HTML was generated before the visit.

To build both examples for deployment, run `pnpm build` followed by
`pnpm --filter '@examples/react-router*' run build`.
