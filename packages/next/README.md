# @intlstack/next

Translations and languages in the URL for Next.js, with the App Router.

```sh
npm install @intlstack/next
```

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

A path in `ignore`, such as `defineRouting({ config, ignore: ["/admin"] })`, is left as it is: its page is in `app/admin`.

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
import { createCatalog, hasLocale, type LocaleTools } from "@intlstack/next";
import { notFound } from "next/navigation";
import { locale } from "next/root-params";

import en from "./messages/en.json";
import { config } from "./routing";

const catalog = createCatalog({
	config,
	messages: { en, fr: () => import("./messages/fr.json") },
});

export type AppTools = LocaleTools<typeof catalog>;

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

### Choose messages for a page

Compose the catalogs the page needs on the server. For example, use
`createCatalog({ config, bundles: { common, cart } })` in `i18n.ts` and call `t("cart.empty")` on the server.
The provider below receives both namespaces in `messages`. Client Components can call
`useTranslations("cart")("empty")`. When the language changes, the next server response supplies a fresh
snapshot. Keep loader functions on the server.

## Client Components: `providers.tsx`

The server sends the browser only the messages of the page's locale and its fallbacks:

```tsx
"use client";

import { createI18n, I18nProvider } from "@intlstack/next";
import { type ReactNode, useMemo } from "react";

import type { AppTools } from "./i18n";
import { config, routing } from "./routing";

type Page = Pick<AppTools, "locale" | "messages">;

function createAppI18n({ locale, messages }: Page) {
	return createI18n({ config, locale, messages });
}

// Types the keys of `useTranslations`.
declare module "@intlstack/next" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}

export function Providers(props: Page & { children: ReactNode }) {
	const { children, locale, messages } = props;
	const i18n = useMemo(
		() => createAppI18n({ locale, messages }),
		[locale, messages],
	);
	return (
		<I18nProvider i18n={i18n} routing={routing}>
			{children}
		</I18nProvider>
	);
}
```

`app/[locale]/layout.tsx`:

```tsx
export default async function Layout({ children }: { children: ReactNode }) {
	const { locale, messages } = await getI18n();
	return (
		<html lang={locale}>
			<body>
				<Providers locale={locale} messages={messages}>
					{children}
				</Providers>
			</body>
		</html>
	);
}
```

Then use the hooks in any Client Component:

```tsx
"use client";

export function Cart() {
	const t = useTranslations();
	return <button>{t("title")}</button>;
}
```

## Links and changing the language

Import `Link` from here instead of `next/link`. It has the same props, and works in Server Components too:

```tsx
import { Link } from "@intlstack/next";

<Link href="/about">About</Link>; // "/about", or "/fr/about" on a French page
```

`setLocale` saves the language, and opens the same page in it:

```tsx
"use client";

import { useLocale } from "@intlstack/next";

export function French() {
	const { locale, pending, setLocale } = useLocale();
	return (
		<button
			type="button"
			aria-pressed={locale === "fr"}
			aria-busy={pending === "fr"}
			onClick={() => setLocale("fr").catch(console.error)}
		>
			Français
		</button>
	);
}
```

Next schedules the navigation before the new page renders. Use `locale` to mark the active language and
`pending` to show progress while the page changes.

Next creates everything inside `[locale]` again for the new language, so the state of its components starts again. Keep
what must stay, such as a cart, in a cookie, in the browser's storage or on your server.

Next's own `useRouter` and `redirect` do not add the language. Add it yourself:

```ts
router.push(routing.localizeUrl("/about", locale)); // "/fr/about"
```

## Without a server: `output: "export"`

`proxy.ts` needs a server, so a site of only files needs two changes:

1. Give every language a prefix, because each has its own files: `defineRouting({ config, prefix: "always" })`.
2. Add a page for `/` that opens the reader's language. See the demo in `examples/next-static`.
