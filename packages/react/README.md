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
