"use client";

import { IntlstackError } from "intlstack";
import type { RegisteredI18n } from "intlstack/state";
import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * Holds the state of the app. It is undefined outside the provider.
 *
 * **Example** (Reading it without a hook of the package)
 *
 * ```ts
 * function useMaybeI18n() {
 * 	return useContext(I18nContext);
 * }
 * ```
 */
export const I18nContext = /* @__PURE__ */ createContext<
	RegisteredI18n | undefined
>(undefined);

/**
 * Gives the state of the app, and renders the component again after each change of the language.
 *
 * **Example** (The hook that gives the language)
 *
 * ```ts
 * function useCurrentLocale(): string {
 * 	return useI18n().snapshot.locale;
 * }
 * ```
 *
 * @internal
 * @returns The state, and the language at this moment
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useI18n(): {
	readonly i18n: RegisteredI18n;
	readonly snapshot: ReturnType<RegisteredI18n["getSnapshot"]>;
} {
	const i18n = useContext(I18nContext);
	if (!i18n) {
		throw new IntlstackError("NO_PROVIDER", { detail: "I18nProvider" });
	}

	const { getSnapshot, subscribe } = i18n;
	const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
	return { i18n, snapshot };
}
