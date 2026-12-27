# intlstack

The whole i18n stack with no other dependencies: a message **engine**, locale **routing**, and SDKs for React,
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

> **Status: early.** The packages are on npm, and the API still changes between `0.x` versions. There is no command
> line tool yet: finding missing translations is planned.

## Credits

Thank you to the people behind these projects, which gave us ideas:
[next-intl and use-intl](https://github.com/amannn/next-intl), [Paraglide](https://github.com/opral/paraglide-js),
[FormatJS](https://github.com/formatjs/formatjs), [Lingui](https://github.com/lingui/js-lingui),
[i18next](https://github.com/i18next/i18next), [Tolgee](https://github.com/tolgee/tolgee-js),
[Intlayer](https://github.com/aymericzip/intlayer) and [TanStack Router](https://github.com/TanStack/router).
