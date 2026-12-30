import type {
	I18nProviderProps as ReactI18nProviderProps,
	RegisteredLocale,
} from "@intlstack/react";
import { usePageProvider } from "@intlstack/react/adapter";
import type { Routing } from "@intlstack/routing";
import { type ReactElement, useCallback, useEffect, useRef } from "react";
import { useLocation, useNavigate, useRevalidator } from "react-router";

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
	const { routing } = props;
	const location = useLocation();
	const navigate = useNavigate();
	const { revalidate } = useRevalidator();

	// A later switch, a new page or unmount supersedes a pending navigation.
	const latest = useRef<{ key: string; saving: Promise<string> } | undefined>(
		undefined,
	);
	useEffect(
		() => () => {
			if (latest.current?.key === location.key) latest.current = undefined;
		},
		[location.key],
	);
	const setLocale = useCallback(
		async (locale: RegisteredLocale) => {
			// React Router removes the basename in useLocation and restores it on navigation.
			const saving = routing.client.changeLocale(location, locale);
			latest.current = { key: location.key, saving };
			const url = await saving;
			if (latest.current?.saving !== saving) return;
			if (!url.startsWith("/")) {
				window.location.replace(url);
				return;
			}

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
		[location, navigate, revalidate, routing],
	);

	return usePageProvider(props, setLocale);
}
