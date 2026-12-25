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

**Early version.** The API still changes between `0.x` versions.
