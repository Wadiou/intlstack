# @intlstack/routing

Languages in the URL, for any framework.

```sh
npm install @intlstack/routing intlstack
```

```ts
import { defineRouting } from "@intlstack/routing";
import { defineConfig } from "intlstack";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const routing = defineRouting({ config });

routing.localizeUrl("/about", "fr"); // "/fr/about"
routing.delocalizeUrl("/fr/about"); // { locale: "fr", path: "/about" }

// On a server: the language, where to redirect, and the cookies to send
await routing.server.resolveRequest(request);

// In a browser: save the language, and get the new URL
await routing.client.changeLocale(window.location, "fr"); // "/fr/about"
```

**Early version.** The API still changes between `0.x` versions.

## Localized pathnames

Use your app's route as the key. Each locale can give that route a public name.

```ts
const pathnames = {
	"/about": { fr: "/a-propos" },
	"/products": { fr: "/produits" },
} as const;
const routing = defineRouting({ config, pathnames });

routing.localizeUrl("/about", "fr"); // "/fr/a-propos"
routing.localizeUrl("/products/42?q=1", "fr"); // "/fr/produits/42?q=1"
routing.delocalizeUrl("/fr/a-propos"); // { locale: "fr", path: "/about" }
```

The longest matching route wins. Remaining segments, query parameters and fragments stay intact.
These mappings translate literal paths. They do not translate product IDs or slugs.
If your framework matches routes before middleware runs, register the public paths as aliases
or rewrite them before matching.

## One domain per locale

Give each locale a distinct host. A bare host uses HTTPS. An absolute URL can include a
port and a deployment path. Domain routing defaults to `prefix: "never"`.

```ts
const routing = defineRouting({
	config,
	pathnames,
	domains: { en: "example.com", fr: "https://example.fr/shop" },
});

routing.localizeUrl("/about", "fr"); // "/a-propos"
await routing.client.changeLocale("https://example.com/about", "fr");
// "https://example.fr/shop/a-propos"
routing.delocalizeUrl("https://example.fr/shop/a-propos");
// { locale: "fr", path: "/about" }
```

Pass the full request URL or `window.location` to detect the host. A matching domain
takes precedence over saved preferences. Use `localizeUrl` for app paths and navigate
to the absolute URL returned by `client.changeLocale` when switching hosts.

## Alternate links for search engines

Pass the absolute public URL to `routing.alternateLinks()`. The result includes the
current language and every other translation in configuration order. The final
`x-default` link uses the default locale’s domain and translated path without a
language prefix. Query parameters stay in the links. Fragments are dropped.

```tsx
const links = routing.alternateLinks("https://example.fr/shop/a-propos");
// en         https://example.com/about
// fr         https://example.fr/shop/a-propos
// x-default  https://example.com/about

// Render inside the document head.
links.map((link) => <link key={link.hrefLang} {...link} />);
```

For a site mounted at `/shop`, pass the framework's base path so the locale
comes after it. A deployment path configured on a language domain takes
precedence over the shared base path.

On a static export with `prefix: "always"`, use the generated default-language
page for `x-default`. This avoids linking to an unprefixed route that requires
a server. The Next.js static example sets this metadata when you provide
`SITE_ORIGIN` at build time.

```ts
const links = routing.alternateLinks("https://example.org/shop/fr/a-propos", {
	basePath: "/shop",
	xDefault: "defaultLocale",
});
// With English as the default, x-default points to https://example.org/shop/en/about.
```

For an HTTP response, use the same links to build a `Link` header.

```ts
if (links.length) {
	headers.append("Link", links.map(({ href, hrefLang }) =>
		`<${href}>; rel="alternate"; hreflang="${hrefLang}"`
	).join(", "));
}
```

With `prefix: "never"` on a single domain, a path that belongs to exactly one
locale selects that locale even if the browser previously saved a different one.
Shared paths still use saved preferences and language detection.

Ignored pages return an empty array. So do pages where multiple languages share
the same URL, for example when the only language signal is a cookie.
