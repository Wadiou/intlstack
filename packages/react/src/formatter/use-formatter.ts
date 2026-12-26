"use client";

import type { Formatter } from "intlstack";
import type { RegisteredFormats } from "intlstack/state";

import { ToolsContext, useI18n } from "../provider/i18n-context.ts";

/**
 * Gives the functions that write numbers, dates and lists in the current language.
 *
 * **Example** (A price)
 *
 * ```tsx
 * function Price({ value }: { value: number }) {
 * 	const format = useFormatter();
 * 	return <b>{format.number(value, "money")}</b>;
 * }
 * ```
 *
 * @returns The functions, with the styles of the app
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useFormatter(): Formatter<RegisteredFormats> {
	return useI18n(ToolsContext).format;
}
