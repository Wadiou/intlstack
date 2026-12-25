"use client";

import { createFormatter, type Formatter } from "intlstack";
import type { RegisteredFormats } from "intlstack/state";
import { useMemo } from "react";

import { useI18n } from "../provider/i18n-context.ts";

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
	const { i18n, snapshot } = useI18n();
	const { config } = i18n;
	const { locale } = snapshot;
	return useMemo(() => createFormatter({ config, locale }), [config, locale]);
}
