"use client";

import {
	type LocaleControls,
	LocaleContext,
	useI18n,
} from "../provider/i18n-context.ts";

/**
 * Gives the current language, and the function that changes it.
 *
 * `pending` is the destination locale while messages load or a page router
 * saves and navigates. The active locale remains available until the switch.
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
	return useI18n(LocaleContext);
}
