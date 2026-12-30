"use client";

import type {
	I18nProviderProps as ReactI18nProviderProps,
	RegisteredLocale,
} from "@intlstack/react";
import { usePageProvider } from "@intlstack/react/adapter";
import type { Routing } from "@intlstack/routing";
import { usePathname, useRouter } from "next/navigation.js";
import { type ReactElement, useCallback, useEffect, useRef } from "react";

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
	const { routing } = props;
	const router = useRouter();
	// Without the `basePath`, which the router adds again: "/fr/about"
	const pathname = usePathname();

	// A later switch, a new page or unmount supersedes a pending navigation.
	const latest = useRef<Promise<string> | undefined>(undefined);
	useEffect(
		() => () => {
			latest.current = undefined;
		},
		[],
	);
	const setLocale = useCallback(
		async (locale: RegisteredLocale) => {
			// Next supplies the app path without its basePath. Compare browser paths separately.
			const current = window.location.pathname;
			const saving = routing.client.changeLocale(pathname, locale);
			latest.current = saving;
			const target = await saving;
			if (latest.current !== saving) return;
			if (window.location.pathname !== current) return;

			// An unprefixed route needs fresh server data even when its URL stays the same.
			if (target === pathname) {
				router.refresh();
				return;
			}

			// Search and hash can change while persistence is pending.
			const { search, hash } = window.location;
			const href = target + search + hash;
			if (target.startsWith("/")) router.replace(href, { scroll: false });
			else window.location.replace(href);
		},
		[pathname, router, routing],
	);

	return usePageProvider(props, setLocale);
}
