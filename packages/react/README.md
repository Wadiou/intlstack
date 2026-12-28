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
