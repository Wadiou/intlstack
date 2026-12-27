"use client";

import type { RegisteredI18n } from "intlstack/state";

import { ToolsContext, useI18n } from "../provider/i18n-context.ts";

/**
 * The time zone of the reader, and how to change it.
 *
 * **Example** (A reader in Algiers)
 *
 * ```ts
 * function show({ timeZone }: TimeZoneControls): string {
 * 	return timeZone ?? "the one of the machine";
 * }
 * ```
 */
export type TimeZoneControls = {
	/** The time zone of the reader, or the one of the config. */
	readonly timeZone: string | undefined;
	/** Changes the time zone of the texts and the formats. */
	readonly setTimeZone: RegisteredI18n["setTimeZone"];
};

/**
 * Gives the time zone, and the function that changes it.
 *
 * **Example** (Using the zone of the browser)
 *
 * ```tsx
 * function UseMyZone() {
 * 	const { setTimeZone } = useTimeZone();
 * 	const mine = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
 * 	return <button onClick={() => setTimeZone(mine())}>Use my time zone</button>;
 * }
 * ```
 *
 * @returns The time zone and `setTimeZone`
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useTimeZone(): TimeZoneControls {
	const { timeZone, setTimeZone } = useI18n(ToolsContext);
	return { timeZone, setTimeZone };
}
