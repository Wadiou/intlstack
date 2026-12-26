# intlstack

Translations, numbers, dates and lists for any JavaScript app. It has no dependencies.

For React, install [`@intlstack/react`](https://www.npmjs.com/package/@intlstack/react) instead. It comes with this package.

```ts
import { createTranslator, defineConfig } from "intlstack";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const messages = {
	en: { cart: "{count, plural, one {# item} other {# items}}" },
	fr: { cart: "{count, plural, one {# article} other {# articles}}" },
};

const t = createTranslator({ config, locale: "fr", messages });

t("cart", { count: 2 }); // "2 articles"
```

**Early version.** The API still changes between `0.x` versions.

## Share message downloads

Use `createCatalog` when several requests or jobs need the same lazy messages. Create it once for
each set of shared messages. Each reader picks a locale independently.

```ts
import { createCatalog } from "intlstack";

const catalog = createCatalog({
	config,
	messages: {
		en: messages.en,
		fr: () => import("./fr.json"),
	},
});

const { t: translate, format } = await catalog.get({
	locale: "fr",
	timeZone: "Europe/Paris",
});
translate("cart", { count: 2 });
format.date(new Date());
```

`get` waits for the locale and its fallbacks. The returned translator and formatter stay fixed to
that reader. If every source is a plain message object, you can also use `getSync` without awaiting.

```ts
const shop = createCatalog({ config, messages });
const reader = shop.getSync({ locale: "en" });
reader.t("cart", { count: 2 }); // "2 items"
```

Use `catalog.load("fr")` for the raw messages and fallbacks. Concurrent calls share downloads.
Successful downloads stay in that catalog. If a loader fails, the call rejects with
`LOAD_FAILED` and the next call retries the failed source. Loading a language leaves the
active language of your app unchanged.

## Switch languages with a shared catalog

Pass the catalog to each instance that needs its own language. On a server, create an instance
per request and share the catalog only between readers who use the same messages.

```ts
import { createI18n } from "intlstack/state";

const first = createI18n({ catalog, locale: "en" });
const second = createI18n({ catalog, locale: "en" });

await first.setLocale("fr");
first.locale; // "fr"
second.locale; // "en"

await second.setLocale("fr"); // Reuses the French messages.
```

Each instance tracks its own pending change and notifies its own subscribers. For a single
instance, `createI18n({ config, messages })` still creates a private message store.
