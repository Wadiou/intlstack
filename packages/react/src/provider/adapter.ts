"use client";

// Internal entry for page routers. Each framework owns navigation and supplies its URL rules.
import type { RegisteredI18n, RegisteredLocale } from "intlstack/state";
import {
	createContext,
	createElement,
	type ReactElement,
	useCallback,
} from "react";

import { LocaleContext, useI18n } from "./i18n-context.ts";
import { type I18nProviderProps, useProvider } from "./i18n-provider.ts";

/**
 * The path conversion supplied by the router.
 */
type LocalizeUrl = (path: string, locale: RegisteredLocale) => string;
const UrlContext = /* @__PURE__ */ createContext<LocalizeUrl | undefined>(
	undefined,
);

/**
 * A page store and its navigation callbacks.
 */
type PageProps = I18nProviderProps & {
	readonly localizeUrl: LocalizeUrl;
	readonly setLocale: RegisteredI18n["setLocale"];
};

/**
 * Provides the router's locale action and URL rules without copying the store.
 *
 * @internal
 * @param props - The current page and router callbacks
 * @returns The page with localized navigation
 */
export function PageProvider(props: PageProps): ReactElement {
	const page = useProvider(props, props.setLocale);
	return createElement(UrlContext.Provider, { value: props.localizeUrl }, page);
}

/**
 * Localizes links using the current snapshot, including after a page replacement.
 *
 * @internal
 * @returns The URL localizer for this page
 */
export function useLocalizeUrl(): (path: string) => string {
	const localize = useI18n(UrlContext);
	const { locale } = useI18n(LocaleContext);
	return useCallback(
		(path: string) => localize(path, locale),
		[localize, locale],
	);
}
