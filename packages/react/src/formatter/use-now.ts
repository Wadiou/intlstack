"use client";
import { useEffect, useState } from "react";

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
	const [value, setValue] = useState(() => now ?? new Date());
	useEffect(() => {
		if (
			!updateInterval ||
			updateInterval < 0 ||
			!Number.isFinite(updateInterval)
		)
			return;
		const timer = setInterval(() => setValue(new Date()), updateInterval);
		return () => clearInterval(timer);
	}, [updateInterval]);
	return value;
}
