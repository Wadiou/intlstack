"use client";

import {
	I18nProvider as ReactI18nProvider,
	type I18nProviderProps as ReactI18nProviderProps,
	type RegisteredLocale,
} from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import { usePathname, useRouter } from "next/navigation.js";
import {
	createContext,
	createElement,
	type ReactElement,
	useMemo,
} from "react";

/** The routing of the app, for `Link`. Undefined outside the provider. */
export const RoutingContext = /* @__PURE__ */ createContext<
	Routing<RegisteredLocale> | undefined
>(undefined);

/**
 * What `I18nProvider` needs in Next.
 *
 * **Example** (In `providers.tsx`)
 *
 * ```tsx
 * const props: I18nProviderProps = { i18n, routing, children: <App /> };
 * ```
 */
export type I18nProviderProps = ReactI18nProviderProps & {
	/** From `defineRouting`. */
	readonly routing: Routing<RegisteredLocale>;
};

/**
 * Gives the hooks and `Link` the locale of the page. In Next, `setLocale` opens the same page in the other locale.
 *
 * **Example** (Around the whole app)
 *
 * ```tsx
 * <I18nProvider i18n={i18n} routing={routing}>
 * 	{children}
 * </I18nProvider>
 * ```
 *
 * @param props - The state, the routing, and the app
 * @returns The app
 */
export function I18nProvider(props: I18nProviderProps): ReactElement {
	const { children, i18n, routing } = props;
	const router = useRouter();
	// Without the `basePath`, which the router adds again: "/fr/about"
	const pathname = usePathname();

	const nextI18n = useMemo(
		() => ({
			...i18n,
			setLocale: async (locale: RegisteredLocale) => {
				const { hash, search } = window.location;
				const url = pathname + search + hash;

				// Saves "fr", and gives the page in it: "/about?page=2" => "/fr/about?page=2"
				const localizedUrl = await routing.client.changeLocale(url, locale);

				// With the prefix `never`, the URL is the same in every locale. The server reads the saved one again.
				if (localizedUrl === url) router.refresh();
				// The server sends the page with its messages. `replace`, so the back button does not return to English.
				else router.replace(localizedUrl, { scroll: false });
			},
		}),
		[i18n, pathname, router, routing],
	);

	return createElement(
		RoutingContext.Provider,
		{ value: routing },
		createElement(ReactI18nProvider, { i18n: nextI18n }, children),
	);
}
