"use client";
import type { Messages } from "intlstack";

import { ToolsContext, useI18n } from "../provider/i18n-context.ts";

/**
 * Reads unformatted messages, filling missing entries from fallback locales.
 * @returns The active and fallback messages in lookup order
 */
export function useMessages(): Messages {
	return useI18n(ToolsContext).snapshot.messages;
}
