"use client";
import type { Messages } from "intlstack";

import { ToolsContext, useI18n } from "../provider/i18n-context.ts";

/**
 * Reads the active locale's unformatted tree. Use t.raw for fallback lookup.
 * @returns The messages loaded for the current locale
 */
export function useMessages(): Messages {
	return useI18n(ToolsContext).messages;
}
