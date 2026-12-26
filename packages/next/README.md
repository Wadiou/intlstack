# @intlstack/next

Translations and languages in the URL for Next.js, with the App Router.

**In progress.** Only the step for `proxy.ts` is here.

Put your pages in `app/[locale]`, then create `proxy.ts`:

```ts
import { defineConfig, defineRouting } from "@intlstack/next";
import { createI18nProxy } from "@intlstack/next/proxy";

const intl = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const routing = defineRouting({ config: intl });

export const proxy = createI18nProxy(routing);

// Not the API, the files of Next, or a file such as "/logo.png"
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
```

| The reader opens | Saved locale | Result |
| --- | --- | --- |
| `/about` | `en` | shows `app/[locale]/about` in English |
| `/about` | `fr` | goes to `/fr/about` |
| `/fr/about` | none | shows the page in French, and saves `fr` |

## With your own code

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
