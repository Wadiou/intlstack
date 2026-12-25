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
