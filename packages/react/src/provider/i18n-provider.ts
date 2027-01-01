"use client";

import type { RegisteredI18n, RegisteredLocale } from "intlstack/state";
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
 * function Page(props: I18nProviderProps) {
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
	/** The same request timestamp on the server and during hydration, in milliseconds. */
	readonly now?: number | undefined;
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
	return useProvider(props, props.i18n.setLocale);
}

/**
 * Reads page data from the original store. Routers supply their own navigation callback.
 *
 * @internal
 * @param props - The store and its children
 * @param setLocale - The action exposed by useLocale
 * @param pendingLocale - Locale being requested by a page router
 * @returns The children with translation and locale controls
 */
export function useProvider(
	props: I18nProviderProps,
	setLocale: RegisteredI18n["setLocale"],
	pendingLocale?: RegisteredLocale,
): ReactElement {
	const { children, i18n, now } = props;
	const { config, getSnapshot, setTimeZone, subscribe } = i18n;
	const {
		locale,
		timeZone,
		t,
		pending: loadingLocale,
	} = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
	const pending = pendingLocale ?? loadingLocale;
	// Pending changes keep the tools of the active locale.
	const tools = useMemo(
		() => ({
			// Capture lazy messages with their translator, independently of pending updates.
			snapshot: getSnapshot(),
			t,
			config,
			locale,
			timeZone,
			setTimeZone,
			now: now === undefined ? undefined : new Date(now),
		}),
		[getSnapshot, t, config, locale, timeZone, setTimeZone, now],
	);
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
