"use client";
import { useContext, useEffect, useState } from "react";

import { ToolsContext } from "../provider/i18n-context.ts";

/**
 * Reads the current time, optionally ticking while mounted.
 * @param options - Initial server time for hydration and refresh interval in milliseconds
 * @param options.now - Server time
 * @param options.updateInterval - Milliseconds between updates
 * @returns The current clock sample
 */
export function useNow(
	options: { readonly now?: Date; readonly updateInterval?: number } = {},
): Date {
	const { updateInterval, now } = options;
	const ticking =
		updateInterval !== undefined &&
		updateInterval > 0 &&
		Number.isFinite(updateInterval);
	const serverTime = useContext(ToolsContext)?.now;
	const initial = now ?? serverTime;
	const [value, setValue] = useState(() => initial ?? new Date());
	useEffect(() => {
		if (!ticking) return;
		const timer = setInterval(() => setValue(new Date()), updateInterval);
		return () => clearInterval(timer);
	}, [ticking, updateInterval]);
	return ticking ? value : (initial ?? value);
}
