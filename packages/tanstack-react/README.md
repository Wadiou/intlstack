# @intlstack/tanstack-react

Translations and languages in the URL for React apps with TanStack Router or TanStack Start.

```sh
npm install @intlstack/tanstack-react
```

`src/i18n.ts`, for an app without a server:

```ts
import {
	createI18n,
	defineConfig,
	defineRouting,
	localStorage,
} from "@intlstack/tanstack-react";

import en from "./messages/en.json";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });

// "/about" and "/fr/about". The language is saved in the browser.
export const routing = defineRouting({ config, persist: [localStorage()] });

export const i18n = createI18n({
	config,
	// French is only downloaded when it is needed.
	messages: { en, fr: () => import("./messages/fr.json") },
});

declare module "@intlstack/tanstack-react" {
	interface Register {
		i18n: typeof i18n;
	}
}
```

`src/router.tsx`:

```ts
import { setupI18n } from "@intlstack/tanstack-react";
import { createRouter } from "@tanstack/react-router";

import { i18n, routing } from "./i18n.ts";
import { routeTree } from "./routeTree.gen.ts";

export const router = createRouter({ routeTree });

setupI18n({ i18n, router, routing });
```

Then use TanStack's own `Link` and `navigate`, with `useTranslations` and `useLocale`:

```tsx
const t = useTranslations();
const { setLocale } = useLocale();

<Link to="/about">{t("about")}</Link>; // "/about", or "/fr/about" in French
<button onClick={() => setLocale("fr")}>Français</button>;
```

With TanStack Start, `i18nMiddleware` and `setupI18n` come from `@intlstack/tanstack-react/start`.

When requests use the same translations, create one catalog at module scope. Create an i18n instance inside `getRouter()` so each request has its own locale. Start sends that locale to the browser for hydration.

```ts
import { createCatalog, createI18n } from "@intlstack/tanstack-react";
import { setupI18n } from "@intlstack/tanstack-react/start";
import { createRouter } from "@tanstack/react-router";

import { config, messages, routing } from "./i18n.ts";
import { routeTree } from "./routeTree.gen.ts";

const catalog = createCatalog({ config, messages });

export async function getRouter() {
	const router = createRouter({ routeTree });
	const i18n = createI18n({ catalog });

	await setupI18n({ router, i18n, routing });
	return router;
}
```

There is a small app for each case in the [examples](https://github.com/Wadiou/intlstack/tree/main/examples): Router, Start, pages built in advance, and a language that is only suggested.

**Early version.** The API still changes between `0.x` versions.
