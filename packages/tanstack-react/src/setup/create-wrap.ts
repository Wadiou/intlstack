import { I18nProvider, type RegisteredI18n } from "@intlstack/react";
import {
	createElement,
	type ReactElement,
	type ReactNode,
	useEffect,
	useState,
} from "react";

/**
 * A component around the whole app, as the `Wrap` option of TanStack takes it.
 *
 * **Example** (One that adds a color to the app)
 *
 * ```tsx
 * const Theme: Wrap = ({ children }) => <div className="dark">{children}</div>;
 * ```
 *
 * @internal
 */
export type Wrap = (props: { readonly children: ReactNode }) => ReactElement;

/**
 * What {@link createWrap} puts around the app.
 *
 * **Example** (An app with nothing around it yet)
 *
 * ```ts
 * const parts: WrapParts = { i18n, ready: i18n.setLocale("fr"), AppWrap: undefined };
 * ```
 *
 * @internal
 */
export type WrapParts = {
	/** The language and the messages. */
	readonly i18n: RegisteredI18n;
	/** The `Wrap` that the app already has, if any. */
	readonly AppWrap: Wrap | undefined;
	/** What to wait for before the first page, if anything. It never fails. */
	readonly ready: Promise<void> | undefined;
};

/**
 * Creates the component that gives the language to every page.
 *
 * **Example** (Waiting for a saved language)
 *
 * ```ts
 * const ready = i18n.setLocale("fr");
 * createWrap({ i18n, ready, AppWrap: undefined }); // shows nothing, then the pages in French
 * ```
 *
 * @internal
 * @param parts - What goes around the app
 * @returns The component
 */
export function createWrap(parts: WrapParts): Wrap {
	const { AppWrap, i18n, ready } = parts;

	return ({ children }) => {
		// True at once when there is nothing to wait for.
		const [isReady, setIsReady] = useState(ready === undefined);
		useEffect(() => {
			void ready?.then(() => setIsReady(true));
		}, []);

		// <I18nProvider><AppWrap>pages</AppWrap></I18nProvider>
		// The provider is outside, so the Wrap of the app can translate too.
		const app = AppWrap
			? createElement(AppWrap, undefined, children)
			: children;
		// Until the language is known, nothing is shown: English must not flash before French.
		return createElement(I18nProvider, { i18n }, isReady ? app : null);
	};
}
