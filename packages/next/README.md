# @intlstack/next

Translations and languages in the URL for Next.js, with the App Router.

**In progress.** Server Components and `proxy.ts` work. Client Components and links come next.

Put your pages, and the root layout, in `app/[locale]`.

`routing.ts`:

```ts
import { defineConfig, defineRouting } from "@intlstack/next";

export const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
});
export const routing = defineRouting({ config });
```

## The URL: `proxy.ts`

```ts
import { createI18nProxy } from "@intlstack/next/proxy";

import { routing } from "./routing";

export const proxy = createI18nProxy(routing);

// Not the API, the files of Next, or a file such as "/logo.png"
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
```

| The reader opens | Saved locale | Result |
| --- | --- | --- |
| `/about` | `en` | shows `app/[locale]/about` in English |
| `/about` | `fr` | goes to `/fr/about` |
| `/fr/about` | none | shows the page in French, and saves `fr` |

### With your own code

`createI18nProxy` is one step. Run your code before it, or change the response after it:

```ts
const i18n = createI18nProxy(routing);

export async function proxy(request: NextRequest) {
	if (isBlocked(request)) return new NextResponse(null, { status: 403 });

	// The page can read this header.
	request.headers.set("x-request-id", crypto.randomUUID());

	const response = await i18n(request);
	response.headers.set("x-frame-options", "DENY");
	return response;
}
```

## Server Components: `i18n.ts`

Next gives the `[locale]` of the page with `next/root-params`, so you do not pass it to each component:

```ts
import { createCatalog, hasLocale } from "@intlstack/next";
import { notFound } from "next/navigation";
import { locale } from "next/root-params";

import en from "./messages/en.json";
import { config } from "./routing";

const catalog = createCatalog({
	config,
	messages: { en, fr: () => import("./messages/fr.json") },
});

export async function getI18n() {
	const current = await locale();
	// "/de/about" is a 404.
	if (!hasLocale(config.locales, current)) notFound();

	return catalog.forLocale(current);
}
```

Then use it in any layout, page or Server Component:

```tsx
export default async function About() {
	const { t, format } = await getI18n();
	return (
		<p>
			{t("title")} {format.number(1200)}
		</p>
	);
}
```

To build a static page for each locale, add this to `app/[locale]/layout.tsx`:

```ts
export function generateStaticParams() {
	return config.locales.map((locale) => ({ locale }));
}
```

`next/root-params` does not work in Server Actions and Route Handlers. There, pass the locale yourself:
`catalog.forLocale(locale)`.
