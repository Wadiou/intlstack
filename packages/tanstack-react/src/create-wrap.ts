import { I18nProvider, type RegisteredI18n } from "@intlstack/react";
import type { AnyRouter } from "@tanstack/react-router";
import {
	createElement,
	type ReactElement,
	type ReactNode,
	useEffect,
	useState,
} from "react";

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
 * **Example** (Waiting for `fr`)
 *
 * ```ts
 * const options: WrapOptions = { i18n, ready: i18n.setLocale("fr"), router };
 * ```
 *
 * @internal
 */
export type WrapOptions = {
	/** The i18n given to `I18nProvider`. */
	readonly i18n: RegisteredI18n;
	/** The TanStack router. Its own `Wrap` is kept. */
	readonly router: AnyRouter;
	/** Nothing is rendered until it resolves. Undefined to render at once. Never rejects. */
	readonly ready: Promise<void> | undefined;
};

/**
 * Creates the TanStack `Wrap` option, which adds `I18nProvider` around the router.
 *
 * **Example** (Waiting for `fr`)
 *
 * ```ts
 * const ready = i18n.setLocale("fr");
 * createWrap({ i18n, ready, router }); // renders nothing, then the router in "fr"
 * ```
 *
 * @internal
 * @param options - The i18n, the router and what to wait for
 * @returns The component
 */
export function createWrap(options: WrapOptions): Wrap {
	const { i18n, ready, router } = options;
	// The `Wrap` passed to `createRouter`, if any.
	const AppWrap: Wrap | undefined = router.options.Wrap;

	return ({ children }) => {
		// Starts as true when there is nothing to wait for.
		const [isReady, setIsReady] = useState(ready === undefined);
		useEffect(() => {
			void ready?.then(() => setIsReady(true));
		}, []);

		// <I18nProvider><AppWrap>{children}</AppWrap></I18nProvider>, so `AppWrap` can use `useTranslations` too.
		const app = AppWrap
			? createElement(AppWrap, undefined, children)
			: children;
		// Renders nothing until the locale is known, so "en" does not flash before "fr".
		return createElement(I18nProvider, { i18n }, isReady ? app : null);
	};
}
