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

const locale = "fr";
const loaded = await catalog.load(locale);
const translate = createTranslator({ config, locale, messages: loaded });
```

`load` returns the requested messages and their fallbacks. Concurrent calls share downloads.
Successful downloads stay in that catalog. If a loader fails, the call rejects with
`LOAD_FAILED` and the next call retries the failed source. Loading a language leaves the
active language of your app unchanged.
