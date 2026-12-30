# @intlstack/react

Translations, numbers, dates and lists for React, with typed keys.

```sh
npm install @intlstack/react
```

```tsx
import {
	createI18n,
	defineConfig,
	I18nProvider,
	useLocale,
	useTranslations,
} from "@intlstack/react";

const i18n = createI18n({
	config: defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
	messages: { en: { hello: "Hello" }, fr: { hello: "Bonjour" } },
});

declare module "@intlstack/react" {
	interface Register {
		i18n: typeof i18n;
	}
}

function Hello() {
	const t = useTranslations();
	const { setLocale } = useLocale();

	return <button onClick={() => setLocale("fr")}>{t("hello")}</button>;
}

export const App = () => (
	<I18nProvider i18n={i18n}>
		<Hello />
	</I18nProvider>
);
```

## Load messages with a feature

Export a catalog named `checkout` from the feature module. Use the same config as the app. Add its type to the
existing registration so TypeScript knows the keys before the module loads.

```tsx
declare module "@intlstack/react" {
	interface Register {
		i18n: typeof i18n;
		bundles: { checkout: typeof import("./checkout/messages").checkout };
	}
}

async function loadCheckout() {
	const { checkout } = await import("./checkout/messages");
	await i18n.addBundles({ checkout });
}

function Checkout() {
	const t = useTranslations("checkout");
	return <button>{t("pay", { price: 5 })}</button>;
}
```

Await `loadCheckout()` before showing the feature. Registration only supplies types. If the component is already
mounted, use `t.has("pay")` while it waits. The existing provider updates when the bundle arrives and keeps it for
later language changes. On a server, use the instance for the current request.

## Time zone

`createI18n` takes a `timeZone`, and `useTimeZone` reads and changes it. `useTranslations` and `useFormatter` follow it.

```tsx
import { useTimeZone } from "@intlstack/react";

function UseMyZone() {
	const { setTimeZone } = useTimeZone();
	const mine = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

	return <button onClick={() => setTimeZone(mine())}>Use my time zone</button>;
}
```

**Early version.** The API still changes between `0.x` versions.

## React Native and Expo Go

Use the same `I18nProvider` and hooks inside native components. The
[Expo SDK 58 example](https://github.com/Wadiou/intlstack/tree/main/examples/react-native)
reads the initial language and time zone from `expo-localization`.

Load polyfills **before** importing the module that creates your i18n instance.
The example's [polyfills.ts](https://github.com/Wadiou/intlstack/blob/main/examples/react-native/polyfills.ts)
loads FormatJS and English and French data for plurals, lists and relative times.
Include data for each language your app uses. Skip the list and relative time imports
if you do not use those formatters.

From the repository root, run `pnpm example:react-native` and open the QR code in Expo Go for SDK 58.
Tap the language button. The item count, fruit list, price range and update time should
switch together. On devices without `Intl.NumberFormat.prototype.formatRange`, intlstack
formats the two prices separately and joins them with a dash.

## Server time and hydration

For server rendering, capture `Date.now()` once per request and pass that same number
to `<I18nProvider i18n={i18n} now={timestamp}>` on the server and in the browser.
Then `useNow()` has the same initial value in both renders. TanStack Start transfers
this timestamp automatically. In other setups, include it in your serialized page data.

Use `useNow({ updateInterval: 60000 })` to start ticking after mount. A hook's own
`now` date takes precedence. Without either value, the hook reads the local clock.
