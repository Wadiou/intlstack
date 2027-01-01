# intlstack

Translations, numbers, dates and lists for any JavaScript app. The default entry has no runtime dependencies.

For React, install [`@intlstack/react`](https://www.npmjs.com/package/@intlstack/react) instead. It comes with this package.

```ts
import { createCatalog, defineConfig } from "intlstack";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const catalog = createCatalog({
	config,
	messages: {
		en: { cart: "{count, plural, one {# item} other {# items}}" },
		fr: { cart: "{count, plural, one {# article} other {# articles}}" },
	},
});

const { t, format } = catalog.forLocale("fr");

t("cart", { count: 2 }); // "2 articles"
format.number(0.5, "percent"); // "50 %"
```

**Early version.** The API still changes between `0.x` versions.

## Which one do I need?

| Can the language change? | Use | Example |
| --- | --- | --- |
| No | `createCatalog` | a backend, an email, a job |
| Yes | `createI18n` | an app in the browser |

## A fixed language: `createCatalog`

Create the catalog once, then call `forLocale` for each request, email or job. `t` and `format` never change language.

```ts
const { t, format } = catalog.forLocale(user.locale, {
	timeZone: user.timeZone,
});
```

A locale can also be downloaded. Then `forLocale` gives a promise:

```ts
const catalog = createCatalog({
	config,
	messages: { en, fr: () => import("./fr.json") },
});

const { t } = await catalog.forLocale("fr");
```

Each locale is downloaded once and kept. If a download fails, `forLocale` rejects with `LOAD_FAILED`, and the next call
tries again.

### Share messages between pages

Give each catalog a name in `bundles`. The name becomes the first part of its keys.

```ts
const common = createCatalog({
	config,
	messages: { en: { save: "Save" }, fr: { save: "Enregistrer" } },
});
const checkout = createCatalog({
	config,
	messages: { en: { pay: "Pay" }, fr: () => import("./checkout/fr.json") },
});
const page = createCatalog({ config, bundles: { common, checkout } });
const { t } = await page.forLocale("fr");

t("common.save"); // "Enregistrer"
t("checkout.pay"); // "Payer"
```

Reuse `common` on another page to share its downloads. The parent config chooses the fallback order and formats.
Each bundle loads the requested language and its fallbacks in parallel. If any bundle has a loader, always await
`forLocale`. You can also pass the page catalog to `createI18n({ catalog: page })`.

### Type-check translation arguments

Use `as const` on the default messages so TypeScript can read the placeholders. Inline messages also keep their
literal text. The same checks apply to `createTranslator`, `createI18n` and registered React hooks.

```ts
const en = {
	greeting: "Hello {name}",
	cart: { items: "{count, plural, one {# item} other {# items}}" },
} as const;

const { t } = createCatalog({ config, messages: { en } }).forLocale("en");
t("greeting", { name: "Sam" });
t("cart.items", { count: 2 });
```

Omitting `name` or passing a boolean for `count` produces a type error. Provide the values used across all
branches of a plural or select. With `t.rich`, each tag also needs a renderer. Plain `t` treats tags as text.

When a key can refer to several messages, or a message has the type `string` (common with imported JSON),
the values stay optional. For the most precise rich text checks, let TypeScript infer the key and result.

### Format values and display names

Pass options directly for a value that changes from one call to the next. For a repeated format, use a named
style. A third argument can override its options for just that call.

```ts
const { format } = catalog.forLocale("en");

format.number(5, { style: "currency", currency: "USD" }); // "$5.00"
format.number(0.125, "percent", { minimumFractionDigits: 1 }); // "12.5%"
format.date(Date.UTC(2026, 0, 5), { weekday: "long", timeZone: "UTC" }); // "Monday"
format.displayName("fr"); // "French"
format.displayName("US", "region"); // "United States"
```

`displayName` defaults to `language`. It also accepts `region`, `currency`, `script` and names from
`formats.displayName`. If the runtime lacks `Intl.DisplayNames`, the formatter reports the error and returns the code.

For `dateRange` and `relativeTime`, pass the style or options after both values. Overrides apply to option-based
styles. Overriding a custom function reports `INVALID_VALUE` and returns the plain value. Custom date and time
functions receive the reader's `timeZone` alongside `locale`.

### Format values inside messages

Use `::` to describe the fields or precision for a single argument.

```ts
const messages = {
  total: "{amount, number, ::currency/EUR .00 sign-accounting}",
  distance: "{km, number, ::unit/kilometer unit-width-full-name}",
  progress: "{percent, number, ::percent scale/0.01}",
  appointment: "{when, date, ::yMMMd} at {when, time, ::jm}",
};
```

With `scale/0.01`, a value of `25` becomes `25%` in English. A BigInt needs a positive safe integer scale.
Use `j` for the locale’s preferred hour cycle, `h` for a 12-hour clock or `H` for a 24-hour clock.
The runtime’s `Intl` implementation supplies field order, separators and support for newer rounding options.
Unknown fields and conflicting styles report `INVALID_MESSAGE`.

### Use it in your own functions

`LocaleTools` is the type of what `forLocale` gives:

```ts
import type { LocaleTools } from "intlstack";

type AppTools = LocaleTools<typeof catalog>;

function cartSummary({ t }: AppTools) {
	return t("cart", { count: 2 });
}
```

To reach `t` anywhere in a request without passing it, keep it in the storage of your framework. In Node.js:

```ts
import { AsyncLocalStorage } from "node:async_hooks";

const requests = new AsyncLocalStorage<AppTools>();

// Once, when the request starts:
requests.run(await catalog.forLocale("fr"), handleRequest);

// Anywhere inside it:
requests.getStore()?.t("cart", { count: 2 }); // "2 articles"
```

`forLocale` also gives `messages`: those of the locale and its fallbacks, to send them from a server to the browser.

### Different messages for each customer

Create one catalog for each customer. Everyone who uses a catalog gets the same
messages, so a function that reads the current customer would show one customer's messages to another.

## A language that changes: `createI18n`

```ts
import { createI18n } from "intlstack/state";

const i18n = createI18n({ config, messages, locale: "en" });

await i18n.setLocale("fr");
i18n.t("cart", { count: 2 }); // "2 articles"
```

On a server that renders pages, create one for each request, so two readers never share a language. Give them the same
catalog, so the messages are downloaded once:

```ts
const i18n = createI18n({ catalog, locale: "fr" });
```

For hydration, send the `messages` from `await catalog.forLocale("fr")` to the browser. Pass them to
`createI18n({ config, locale: "fr", messages })`. This keeps each language separate so the translator can
apply the right plural rules. For display, `i18n.getSnapshot().messages` and React's `useMessages()` give
you one tree with missing entries filled from fallback languages.

### Add a feature to a running app

Load the feature before rendering its first screen. The returned value is the same instance with the new keys
available to TypeScript.

```ts
const i18n = createI18n({ catalog: common });
const page = await i18n.addBundles({ checkout });

page.t("checkout.pay");
await i18n.setLocale("fr");
page.t("checkout.pay"); // "Payer"
```

Every future language switch waits for all bundles added to this instance, even after you leave the feature.
If checkout belongs to just one route, compose a page catalog and create a fresh instance for that route instead.

```ts
const checkoutPage = createCatalog({ config, bundles: { common, checkout } });
const homePage = createCatalog({ config, bundles: { common } });
```

Pass the matching catalog to `createI18n` on each visit. Switching languages on the home page then loads only
`common`. Reusing the catalogs across visits keeps their downloaded messages available.

Adding the same catalog under the same name again is a no-op. Choose names distinct from the default messages and
other bundles, or the call rejects with `DUPLICATE_BUNDLE`. If a download fails, the call rejects with `LOAD_FAILED`
and adds none of the requested bundles. Call it again to retry.

### Refresh downloaded messages

Use `catalog.invalidate("fr")` after publishing new French translations. The next
reader that needs French loads the latest messages. Readers that already hold a
translator keep their original snapshot.

```ts
catalog.invalidate("fr");
const updated = await catalog.forLocale("fr");
```

For an app created with `createI18n({ catalog })`, call
`await i18n.setLocale(i18n.locale)` to refresh the current language and its
fallbacks. This also picks up changes downloaded by another reader of the same
catalog. A failed switch clears `pending` so the app can retry.

### The time zone of the reader

Give it at the start, or change it later. `t` and dates follow it. Without one, the `timeZone` of the config is used.

```ts
const i18n = createI18n({ config, messages, timeZone: "Africa/Algiers" });

i18n.setTimeZone("Asia/Tokyo");
i18n.timeZone; // "Asia/Tokyo"
```

On a server, the machine's time zone is not the reader's. Pass the one you know, such as from their account, or set
`timeZone` in the config, so the server and the browser write the same dates.

## Advanced: one tool at a time

If you already have a translator, use `translateIn` to work inside a group. It reuses the messages and locale of `t`.

```ts
import { translateIn } from "intlstack";

// For messages like { cart: { items: "{count} items" } }
const cart = translateIn(t, "cart");
cart("items", { count: 3 }); // Same as t("cart.items", { count: 3 })
```

The existing `intlstack/state` import also works. With literal messages and a known group, TypeScript checks the keys, arguments and rich text tags inside that group.
For a group name only known at runtime, use `cart.has(key)` to check a key before translating it.

`createTranslator` gives only `t`, and `createFormatter` gives only `format`. Use them when you need just one of the two.

```ts
import { createFormatter, createTranslator } from "intlstack";

const t = createTranslator({ config, locale: "fr", messages });
const format = createFormatter({ config, locale: "fr" });
```
