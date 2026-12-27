# @intlstack/react-router

Server middleware for React Router 7 Framework Mode. Enable `future.v8_middleware` in
`react-router.config.ts`. Register routes for both the unprefixed and localized paths
you serve, such as `/about` and `/fr/about`. React Router matches routes before middleware runs.

In `app/i18n.server.ts`, share a catalog and create the context key once.

```ts
import {
	createCatalog,
	createI18nMiddleware,
	defineConfig,
	defineRouting,
} from "@intlstack/react-router";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const routing = defineRouting({ config });
const catalog = createCatalog({
	config,
	messages: { en: { title: "Shop" }, fr: { title: "Boutique" } },
});

export const { middleware: localize, i18n } = createI18nMiddleware({ routing, catalog });
```

In `app/root.tsx`, register the middleware. Loaders and actions in child routes can
import the same `i18n` key and call `context.get(i18n)`.

```ts
import type { Route } from "./+types/root";
import { i18n, localize } from "./i18n.server";

export const middleware = [localize];

export function loader({ context }: Route.LoaderArgs) {
	const { locale, t } = context.get(i18n);
	return { locale, title: t("title") };
}
```

Each request gets its own locale, translator and formatter. Lazy message downloads
are shared across requests. Return serializable data from loaders and keep functions
such as `t` on the server.
