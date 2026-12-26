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
	const { i18n, router } = options;

	// 1. Adds the locale to links, and removes it before a route is matched.
	router.update({ ...router.options, rewrite: createRewrite(options) });
	// 2. When the app opens in a browser: finds the locale, saves it if needed, loads its messages and corrects the URL.
	// `ready` resolves after that. It is undefined on a server, which does none of it.
	const ready = router.isServer ? undefined : initLocale(options);
	// 3. After that, each `setLocale` updates the URL and saves the locale.
	void ready?.then(() => syncLocale(options));
	// 4. Adds `I18nProvider`, which renders nothing until `ready` resolves.
	router.options.Wrap = createWrap({ i18n, ready, router });
}
