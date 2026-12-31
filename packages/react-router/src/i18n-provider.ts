import type {
	I18nProviderProps as ReactI18nProviderProps,
	RegisteredLocale,
} from "@intlstack/react";
import { usePageProvider } from "@intlstack/react/adapter";
import type { Routing } from "@intlstack/routing";
import { type ReactElement, useCallback } from "react";
import { useLocation, useNavigate, useRevalidator } from "react-router";

/** The page state built from loader data and the routing used by the server. */
export type I18nProviderProps = ReactI18nProviderProps & {
	readonly routing: Routing<RegisteredLocale>;
};

/**
 * Renders the locale and messages from the root loader on both server and client.
 * A locale change waits for the navigation or revalidation promise returned by the data router.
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
	const { routing } = props;
	const location = useLocation();
	const navigate = useNavigate();
	const { revalidate } = useRevalidator();

	const prepareNavigation = useCallback(
		async (locale: RegisteredLocale) => {
			// React Router removes the basename in useLocation and restores it on navigation.
			const target = await routing.client.changeLocale(location, locale);
			return () => {
				if (!target.startsWith("/")) {
					window.location.replace(target);
					return;
				}

				// With no prefix the URL stays the same. Read the saved locale again.
				if (target === location.pathname + location.search + location.hash) {
					return revalidate();
				}

				return navigate(target, {
					replace: true,
					preventScrollReset: true,
					state: location.state,
				});
			};
		},
		[location, navigate, revalidate, routing],
	);

	return usePageProvider(props, prepareNavigation, location.key);
}
