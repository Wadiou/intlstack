# @intlstack/react-router

Translations for React Router 7 Framework Mode. Enable `future.v8_middleware` in
`react-router.config.ts`. Register routes for both the unprefixed and localized paths
you serve, such as `/about` and `/fr/about`. React Router matches routes before middleware runs.

In `app/routing.ts`, share the configuration between the server and the browser.

```ts
import { defineConfig, defineRouting } from "@intlstack/react-router";

export const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
export const routing = defineRouting({ config });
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

In `app/root.tsx`, send the locale and its messages to the browser. Both the initial
HTML and the hydrated page use the same loader data. Keep the root loader enabled
when navigating between languages.

```tsx
import { createI18n, I18nProvider } from "@intlstack/react-router";
import { useMemo } from "react";
import { Outlet } from "react-router";
import type { Route } from "./+types/root";
import { i18n, localize } from "./i18n.server";
import { config, routing } from "./routing";

export const middleware = [localize];

export function loader({ context }: Route.LoaderArgs) {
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

Child loaders and actions can read `const { t, format } = context.get(i18n)`. In
components, use `useTranslations()`, `useFormatter()` and `useLocale()`. Calling
`setLocale("fr")` saves French and replaces the current URL with the French URL.
When the URL stays the same, React Router revalidates the loaders instead.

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
[the shop](http://localhost:5187/fr/about). Add an item, then switch to Arabic.
The cart keeps its count while the page changes language and direction.
The [example](../../examples/react-router) uses a root loader for hydration and a
child loader for the translated opening date.

## Deploy without a server

| Mode | Run from the workspace root | What to deploy |
| --- | --- | --- |
| SPA | `pnpm example:react-router-spa` | `examples/react-router-spa/build/client` |
| Prerendered | `pnpm example:react-router-static` | `examples/react-router/build/static/client` |

The [SPA](../../examples/react-router-spa) uses a root `clientLoader` to resolve the
URL and saved language in the browser. It waits for lazy translations before
rendering the page. Configure the SPA host to serve
`index.html` for page URLs such as `/fr/about`.

The prerendered site runs the existing server loaders at build time for each
language. The example's root `shouldRevalidate` reloads the locale and messages
when the path changes, so shared components switch languages with the child route.
Serve `/fr/about/index.html` at `/fr/about` and keep the generated
`.data` files for client navigation. A direct visit to `/about` always serves
the English page because the HTML was generated before the visit.

To build both examples for deployment, run `pnpm build` followed by
`pnpm --filter '@examples/react-router*' run build`.
