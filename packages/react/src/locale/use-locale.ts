"use client";

import type { RegisteredLocale } from "intlstack/state";

import { useI18n } from "../provider/i18n-context.ts";

/**
 * The language of the app, and how to change it.
 *
 * **Example** (A text next to the button of a language)
 *
 * ```ts
 * function status({ locale, pending }: LocaleControls): string {
 * 	return pending === undefined ? `In ${locale}` : `Loading ${pending}`;
 * }
 * ```
 */
export type LocaleControls = {
	/** The current language. */
	readonly locale: RegisteredLocale;
	/** The language that is being downloaded, or undefined. */
	readonly pending: RegisteredLocale | undefined;
	/** Changes the language, and downloads it first when needed. It never fails: a problem goes to `onError`. */
	readonly setLocale: (locale: RegisteredLocale) => Promise<void>;
};

/**
 * Gives the current language, and the function that changes it.
 *
 * **Example** (A button)
 *
 * ```tsx
 * function French() {
 * 	const { pending, setLocale } = useLocale();
 * 	return (
 * 		<button disabled={pending === "fr"} onClick={() => setLocale("fr")}>
 * 			Français
 * 		</button>
 * 	);
 * }
 * ```
 *
 * @returns The language, the one on its way, and `setLocale`
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useLocale(): LocaleControls {
	const { i18n, snapshot } = useI18n();
	const { locale, pending } = snapshot;
	return { locale, pending, setLocale: i18n.setLocale };
}
