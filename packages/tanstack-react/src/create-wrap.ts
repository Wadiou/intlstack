import { I18nProvider, type RegisteredI18n } from "@intlstack/react";
import type { AnyRouter } from "@tanstack/react-router";
import { createElement, type ReactElement, type ReactNode } from "react";

/**
 * The type of the TanStack `Wrap` option: a component around the whole router.
 *
 * **Example** (A theme)
 *
 * ```tsx
 * const Theme: Wrap = ({ children }) => <div className="dark">{children}</div>;
 * ```
 *
 * @internal
 */
export type Wrap = (props: { readonly children: ReactNode }) => ReactElement;

/**
 * The options of {@link createWrap}.
 *
 * **Example** (Wrapping an app)
 *
 * ```ts
 * const options: WrapOptions = { i18n, router };
 * ```
 *
 * @internal
 */
export type WrapOptions = {
	/** The i18n given to `I18nProvider`. */
	readonly i18n: RegisteredI18n;
	/** The TanStack router. Its own `Wrap` is kept. */
	readonly router: AnyRouter;
	/** Restored by Start before React mounts. */
	readonly now?: number;
};

/**
 * Creates the TanStack `Wrap` option, which adds `I18nProvider` around the router.
 *
 * **Example** (Wrapping an app)
 *
 * ```ts
 * const Wrap = createWrap({ i18n, router });
 * ```
 *
 * @internal
 * @param options - The i18n and the router
 * @returns The component
 */
export function createWrap(options: WrapOptions): Wrap {
	const { i18n, router } = options;
	// The `Wrap` passed to `createRouter`, if any.
	const AppWrap: Wrap | undefined = router.options.Wrap;

	return ({ children }) => {
		// <I18nProvider><AppWrap>{children}</AppWrap></I18nProvider>, so `AppWrap` can use `useTranslations` too.
		const app = AppWrap
			? createElement(AppWrap, undefined, children)
			: children;
		return createElement(I18nProvider, { i18n, now: options.now }, app);
	};
}
