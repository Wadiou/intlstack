# intlstack

The i18n stack includes a message **engine**, locale **routing**, and SDKs for React,
TanStack (Router and Start), Next.js and React Router.

| Package | For |
| --- | --- |
| [`intlstack`](packages/core/README.md) | messages, numbers and dates, in any app |
| [`@intlstack/routing`](packages/routing/README.md) | the language in the URL, for any framework |
| [`@intlstack/react`](packages/react/README.md) | a provider and hooks |
| [`@intlstack/tanstack-react`](packages/tanstack-react/README.md) | TanStack Router and Start |
| [`@intlstack/next`](packages/next/README.md) | Next.js with the App Router |
| [`@intlstack/react-router`](packages/react-router/README.md) | React Router 7 |

A framework package includes what it needs, so install only the one of your framework.

## Which API should I use?

| Task | Start here |
| --- | --- |
| Render a request, email or job in one language | Create a catalog once with `createCatalog`. Call `catalog.forLocale(locale)` for each render to get `t` and `format`. |
| Reuse a translator for one group | Call `translateIn(t, "cart")` from `intlstack`. The resulting function takes keys like `"items"` instead of `"cart.items"`. |
| Keep the active language in a running app | Create an instance with `createI18n({ catalog })` and switch with `i18n.setLocale(locale)`. |
| Translate inside a React component | Call `useTranslations()` or `useTranslations("cart")`. Use `useFormatter()` for numbers and dates. |
| Change language from a React component | Call `setLocale` from `useLocale()`. The framework adapter handles navigation. |
| Build a custom router integration | `routing.client.changeLocale(url, locale)` saves the preference through configured storage and returns the URL. Your router handles navigation. |

In plain JavaScript, import `createCatalog` from `intlstack` and `createI18n` from `intlstack/state`.
In React, import the hooks and provider from the same framework package so they share the same routing behavior.
TanStack installs the provider during router setup.

## When a locale switch finishes

`useLocale()` returns the active `locale`, the requested language in `pending` while a switch is underway, and `setLocale`.
Use `pending` to show progress. Read `locale` on the next render to see which language took effect.

| Adapter | What `await setLocale("fr")` waits for |
| --- | --- |
| React | The message load for this request. A failed switch keeps the active translations. |
| Next.js | The preference save attempt and the call to replace or refresh the page. The new page can still be rendering, with `pending` set to `"fr"`. |
| React Router | The save attempt and the router's navigation or revalidation promise, including its loaders. |
| TanStack Router and Start | The message load. Changing the active locale updates local links and history. Saving preferences and switching domains can finish later. |

In Next.js and React Router, leaving the page or making a newer choice prevents a delayed save from starting
an obsolete navigation. A rejected navigation clears its own pending state and rejects the caller's promise.
An earlier call can finish after a newer choice, so use the active locale for the selected language.

> **Status: early.** The packages are on npm, and the API still changes between `0.x` versions. There is no command
> line tool yet: finding missing translations is planned.

## Preparing for 0.3.0

The planned upgrade keeps the existing package paths and function names. Check these call sites when upgrading from 0.2.7.

1. **Scoped translations.** You can keep importing `translateIn` from `intlstack/state`. The new root export is the same function. If you pass a translator typed as `Translate<"cart.items" | "title">`, TypeScript now checks the relative keys too. Use `cart("items")` inside the group and `t("title")` outside it.
2. **Language selectors.** Handle rejected navigation promises. Use `pending` for progress and the active `locale` for the selected option. Test two quick switches and a failed load. The [adapter table](#when-a-locale-switch-finishes) explains when each promise resolves.
3. **Localized routes.** If you added workarounds for translated links, test a nested page, the home page and an absolute URL on each configured domain. Check the generated alternate links before removing any workaround.

## Contributing

See [Naming and responsibilities](CONTRIBUTING.md) when contributing to the packages.

## Credits

Thank you to the people behind these projects, which gave us ideas:
[next-intl and use-intl](https://github.com/amannn/next-intl), [Paraglide](https://github.com/opral/paraglide-js),
[FormatJS](https://github.com/formatjs/formatjs), [Lingui](https://github.com/lingui/js-lingui),
[i18next](https://github.com/i18next/i18next), [Tolgee](https://github.com/tolgee/tolgee-js),
[Intlayer](https://github.com/aymericzip/intlayer) and [TanStack Router](https://github.com/TanStack/router).
