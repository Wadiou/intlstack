"use client";

import { useMemo } from "react";

import {
	type TimeZoneControls,
	ToolsContext,
	useI18n,
} from "../provider/i18n-context.ts";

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
	return useMemo(() => ({ timeZone, setTimeZone }), [timeZone, setTimeZone]);
}
