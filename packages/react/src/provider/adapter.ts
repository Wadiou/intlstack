"use client";

// Internal entry for page routers. Each framework owns navigation and supplies its URL rules.
import type { RegisteredLocale } from "intlstack/state";
import {
	createContext,
	createElement,
	type ReactElement,
	startTransition,
	useCallback,
	useEffect,
	useRef,
	useState,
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
 * @param prepare - Save the choice and return the navigation to run if still current
 * @param pageKey - The pathname or history entry that owns the switch
 * @returns The page with localized navigation
 */
export function usePageProvider(
	props: PageProps,
	prepare: (
		locale: RegisteredLocale,
	) => Promise<void> | Promise<() => void | Promise<void>>,
	pageKey?: string,
): ReactElement {
	const latest = useRef<{ pageKey: string | undefined } | undefined>(undefined);
	const [pending, setPending] = useState<RegisteredLocale>();

	// A save can finish after navigation, even after returning to the original URL.
	useEffect(
		() => () => {
			if (latest.current && latest.current.pageKey === pageKey) {
				latest.current = undefined;
				setPending(undefined);
			}
		},
		[pageKey],
	);

	const setLocale = useCallback(
		(locale: RegisteredLocale) => {
			const request = { pageKey };
			latest.current = request;
			setPending(locale);
			const finish = () => {
				if (latest.current !== request) return;
				latest.current = undefined;
				setPending(undefined);
			};

			const run = async () => {
				const navigate = await prepare(locale);
				if (!navigate || latest.current !== request) return;

				// Next schedules a render. React Router can also return a promise for its loaders.
				let navigation: Promise<void> | undefined;
				startTransition(() => {
					const loaders = navigate();
					if (loaders) navigation = loaders;
					else finish();
				});
				return navigation;
			};

			return run().finally(finish);
		},
		[prepare, pageKey],
	);

	const page = useProvider(props, setLocale, pending);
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
