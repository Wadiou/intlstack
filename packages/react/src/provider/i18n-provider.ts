"use client";

import { createFormatter } from "intlstack";
import type { RegisteredI18n } from "intlstack/state";
import {
	createElement,
	type ReactElement,
	type ReactNode,
	useMemo,
	useSyncExternalStore,
} from "react";

import { LocaleContext, ToolsContext } from "./i18n-context.ts";

/**
 * What `I18nProvider` needs.
 *
 * **Example** (A provider that also sets the direction of the page)
 *
 * ```tsx
 * function Page({ children, i18n }: I18nProviderProps) {
 * 	return (
 * 		<I18nProvider i18n={i18n}>
 * 			<main dir={textDirection(i18n.locale)}>{children}</main>
 * 		</I18nProvider>
 * 	);
 * }
 * ```
 */
export type I18nProviderProps = {
	/** The state of the app, from `createI18n`. On a server, make one for each request. */
	readonly i18n: RegisteredI18n;
	/** The app. */
	readonly children?: ReactNode;
};

/**
 * Gives the hooks inside it the language and the texts of the app.
 *
 * **Example** (Around the whole app)
 *
 * ```tsx
 * <I18nProvider i18n={i18n}>
 * 	<App />
 * </I18nProvider>
 * ```
 *
 * @param props - The state, and the app
 * @returns The app
 */
export function I18nProvider(props: I18nProviderProps): ReactElement {
	const { children, i18n } = props;
	const { config, getSnapshot, setLocale, subscribe } = i18n;
	const { locale, pending, t } = useSyncExternalStore(
		subscribe,
		getSnapshot,
		getSnapshot,
	);

	// A pending change keeps the active translator and formatter until its messages arrive.
	const format = useMemo(
		() => createFormatter({ config, locale }),
		[config, locale],
	);
	const tools = useMemo(() => ({ t, format }), [t, format]);
	const controls = useMemo(
		() => ({ locale, pending, setLocale }),
		[locale, pending, setLocale],
	);

	return createElement(
		LocaleContext.Provider,
		{ value: controls },
		createElement(ToolsContext.Provider, { value: tools }, children),
	);
}
