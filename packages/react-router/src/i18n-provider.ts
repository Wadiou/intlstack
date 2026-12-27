import {
	I18nProvider as ReactI18nProvider,
	type I18nProviderProps as ReactI18nProviderProps,
	type RegisteredLocale,
} from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import {
	createContext,
	createElement,
	type ReactElement,
	useMemo,
} from "react";
import { useLocation, useNavigate, useRevalidator } from "react-router";

/** The current route's locale rules for localized links. */
export const RoutingContext = /* @__PURE__ */ createContext<
	Routing<RegisteredLocale> | undefined
>(undefined);

/** The page state built from loader data and the routing used by the server. */
export type I18nProviderProps = ReactI18nProviderProps & {
	readonly routing: Routing<RegisteredLocale>;
};

/**
 * Renders the locale and messages from the root loader on both server and client.
 * A locale change navigates to the same page in the new language.
 *
 * **Example** (Inside the root route)
 *
 * ```tsx
 * <I18nProvider i18n={page} routing={routing}>
 *   <Outlet />
 * </I18nProvider>
 * ```
 *
 * @param props - The page state, routing and children
 * @returns The page with the React translation hooks
 */
export function I18nProvider(props: I18nProviderProps): ReactElement {
	const { children, i18n, routing } = props;
	const location = useLocation();
	const navigate = useNavigate();
	const { revalidate } = useRevalidator();

	const page = useMemo(
		() => ({
			...i18n,
			setLocale: async (locale: RegisteredLocale) => {
				// React Router removes the basename in useLocation and restores it on navigation.
				const url = await routing.client.changeLocale(location, locale);
				// With no prefix the URL stays the same. Read the saved locale again.
				if (url === location.pathname + location.search + location.hash) {
					await revalidate();
					return;
				}

				await navigate(url, {
					replace: true,
					preventScrollReset: true,
					state: location.state,
				});
			},
		}),
		[i18n, location, navigate, revalidate, routing],
	);

	return createElement(
		RoutingContext.Provider,
		{ value: routing },
		createElement(ReactI18nProvider, { i18n: page }, children),
	);
}
