"use client";

import { IntlstackError, type Messages } from "intlstack";
import type { RegisteredI18n } from "intlstack/state";
import { type Context, createContext, useContext } from "react";

/**
 * The language of the app, and how to change it.
 *
 * **Example** (A text next to the button of a language)
 *
 * ```ts
 * function status({ locale, pending }: LocaleControls): string {
 * 	return pending === undefined ? `In ${locale}` : `Loading ${pending}`;
 * }
 * ```
 */
export type LocaleControls = Pick<
	RegisteredI18n,
	"locale" | "pending" | "setLocale"
>;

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
export type TimeZoneControls = Pick<RegisteredI18n, "timeZone" | "setTimeZone">;

/** The active language tools stay together while a new language is pending. */
type Tools = {
	readonly now: Date | undefined;
} & TimeZoneControls &
	Pick<RegisteredI18n, "config" | "locale" | "t">;

/** Pass the snapshot through without reading its lazy messages getter. */
export const MessagesContext = /* @__PURE__ */ createContext<
	{ readonly messages: Messages } | undefined
>(undefined);
export const ToolsContext = /* @__PURE__ */ createContext<Tools | undefined>(
	undefined,
);
/** Only components that read the locale need pending updates. */
export const LocaleContext = /* @__PURE__ */ createContext<
	LocaleControls | undefined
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
