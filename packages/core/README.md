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
