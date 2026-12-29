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
type UrlRules = {
	readonly localizeUrl: (path: string, locale: RegisteredLocale) => string;
};
const UrlContext = /* @__PURE__ */ createContext<UrlRules | undefined>(
	undefined,
);

/**
 * A page store and its navigation callbacks.
 */
type PageProps = I18nProviderProps & {
	readonly routing: UrlRules;
};

/**
 * Provides the router's locale action and URL rules without copying the store.
 *
 * @internal
 * @param props - The current page and router callbacks
 * @param setLocale - The router navigation callback
 * @returns The page with localized navigation
 */
export function usePageProvider(
	props: PageProps,
	setLocale: RegisteredI18n["setLocale"],
): ReactElement {
	const page = useProvider(props, setLocale);
	return createElement(UrlContext.Provider, { value: props.routing }, page);
}

/**
 * Localizes links using the current snapshot, including after a page replacement.
 *
 * @internal
 * @returns The URL localizer for this page
 */
export function useLocalizeUrl(): (path: string) => string {
	const routing = useI18n(UrlContext);
	const { locale } = useI18n(LocaleContext);
	return useCallback(
		(path: string) => routing.localizeUrl(path, locale),
		[routing, locale],
	);
}
