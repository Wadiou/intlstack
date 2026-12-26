"use client";

import { type Formatter, IntlstackError } from "intlstack";
import type { RegisteredFormats, RegisteredI18n } from "intlstack/state";
import { type Context, createContext, useContext } from "react";

/** The active language tools stay together while a new language is pending. */
type Tools = {
	readonly t: RegisteredI18n["t"];
	readonly format: Formatter<RegisteredFormats>;
};

/** Only components that read the locale need pending updates. */
type Controls = Pick<RegisteredI18n, "locale" | "pending" | "setLocale">;

export const ToolsContext = /* @__PURE__ */ createContext<Tools | undefined>(
	undefined,
);
export const LocaleContext = /* @__PURE__ */ createContext<
	Controls | undefined
>(undefined);

/**
 * Reads the nearest provider's value for a hook.
 *
 * @internal
 * @param context - The tools or locale controls
 * @returns The value of the current provider
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useI18n<Value>(context: Context<Value | undefined>): Value {
	const value = useContext(context);
	if (value === undefined) {
		throw new IntlstackError("NO_PROVIDER", { detail: "I18nProvider" });
	}

	return value;
}
