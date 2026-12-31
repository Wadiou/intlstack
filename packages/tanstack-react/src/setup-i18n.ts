import type { RegisteredI18n, RegisteredLocale } from "@intlstack/react";
import type { Routing } from "@intlstack/routing";
import type { AnyRouter } from "@tanstack/react-router";

import { initializeClient } from "./client-locale.ts";
import { createRewrite } from "./create-rewrite.ts";
import { createWrap, type Wrap } from "./create-wrap.ts";
import { waitForLocale } from "./wait-for-locale.ts";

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
 * Installs the locale rewrite and provider shared by Router and Start.
 *
 * @internal
 * @param options - The router, i18n and routing
 * @param Wrap - Provider wrapper, optionally waiting for the first browser locale
 */
export function connectRouter(
	options: SetupI18nOptions,
	Wrap: Wrap = createWrap(options),
): void {
	const { router } = options;
	router.update({ ...router.options, rewrite: createRewrite(options), Wrap });
}

/**
 * Adds i18n to a TanStack router.
 *
 * **Details**
 *
 * - `Link`, `useNavigate` and `redirect` add the locale to their URLs. Routes stay `/about`, without a locale.
 * - The first locale comes from the URL, then the saved one, then the browser, then `defaultLocale`.
 * - `setLocale` waits for messages. An active locale change updates local links and history immediately.
 *   Preference writes and any cross-domain navigation finish separately.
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
	// Start uses the server-rendered locale. Only a client-only router waits before mounting.
	const wrap = createWrap(options);
	connectRouter(
		options,
		options.router.isServer
			? wrap
			: waitForLocale(wrap, initializeClient(options)),
	);
}
