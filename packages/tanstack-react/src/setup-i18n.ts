import type { RegisteredI18n, RegisteredLocale } from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import type { AnyRouter } from "@tanstack/react-router";

import { syncLocale, initLocale } from "./client-locale.ts";
import { createRewrite } from "./create-rewrite.ts";
import { createWrap } from "./create-wrap.ts";

/**
 * The options of {@link setupI18n}.
 *
 * **Example** (All three)
 *
 * ```ts
 * const options: SetupI18nOptions = { router: createRouter({ routeTree }), i18n, routing };
 * ```
 */
export type SetupI18nOptions = {
	/** From `createRouter`. */
	readonly router: AnyRouter;
	/** From `createI18n`. */
	readonly i18n: RegisteredI18n;
	/** From `defineRouting`. */
	readonly routing: Routing<RegisteredLocale>;
};

/**
 * Sets the two options of the router that i18n needs: `rewrite` and `Wrap`.
 *
 * **Example** (The app opens in `fr`)
 *
 * ```ts
 * const ready = i18n.setLocale("fr");
 *
 * connectRouter({ router, i18n, routing }, ready); // renders nothing, then the router in "fr"
 * ```
 *
 * @internal
 * @param options - The router, i18n and routing
 * @param ready - Nothing is rendered until it resolves. Undefined to render at once
 */
export function connectRouter(
	options: SetupI18nOptions,
	ready: Promise<void> | undefined,
): void {
	const { i18n, router } = options;

	// Adds the locale to links, and removes it before a route is matched: "/fr/about" opens the route "/about".
	router.update({ ...router.options, rewrite: createRewrite(options) });

	// Adds `I18nProvider`, which renders nothing until `ready` resolves.
	router.options.Wrap = createWrap({ i18n, ready, router });
}

/**
 * Adds i18n to a TanStack router.
 *
 * **Details**
 *
 * - `Link`, `useNavigate` and `redirect` add the locale to their URLs. Routes stay `/about`, without a locale.
 * - The first locale comes from the URL, then the saved one, then the browser, then `defaultLocale`.
 * - `setLocale` from `useLocale` also changes the URL, without a reload, and saves the locale.
 * - `useTranslations` and the other hooks work in every route, without an `I18nProvider`.
 *
 * **Example** (A localized link)
 *
 * ```tsx
 * const router = createRouter({ routeTree });
 * setupI18n({ router, i18n, routing });
 *
 * // href is "/fr/about" when the locale is "fr".
 * <Link to="/about">{t("about")}</Link>
 * ```
 *
 * @param options - The router, i18n and routing
 */
export function setupI18n(options: SetupI18nOptions): void {
	// 1. When the app opens in a browser: finds the locale, saves it if needed, loads its messages and corrects the URL.
	// `ready` resolves after that. It is undefined on a server, which does none of it.
	const ready = options.router.isServer ? undefined : initLocale(options);

	// 2. Adds the locale to links, and `I18nProvider` around the router.
	connectRouter(options, ready);

	// 3. After that, each `setLocale` updates the URL and saves the locale.
	void ready?.then(() => syncLocale(options));
}
