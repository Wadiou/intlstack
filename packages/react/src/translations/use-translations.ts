"use client";

import {
	type RegisteredGroup,
	type RegisteredKey,
	type RegisteredMessages,
	translateIn,
} from "intlstack/state";
import { useMemo } from "react";

import { ToolsContext, useI18n } from "../provider/i18n-context.ts";
import { reactTranslate } from "./react-translate.ts";
import type { ReactTranslate } from "./translations.types.ts";

/**
 * Gives the texts of the app in the current language.
 *
 * **Details**
 *
 * The function stays the same until the language, time zone or messages change, so an effect can depend on it.
 *
 * **Example** (A cart, with the keys of its group)
 *
 * ```tsx
 * function Cart() {
 * 	const t = useTranslations("cart");
 * 	return <p>{t("items", { count: 3 })}</p>;
 * }
 * ```
 *
 * @param namespace - A group to look in, such as `cart`, so its keys can be written without it
 * @returns The function that gives the text of a key
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function useTranslations<const Group extends RegisteredGroup = never>(
	namespace?: Group,
): ReactTranslate<RegisteredKey<Group>, RegisteredMessages<Group>> {
	const { t } = useI18n(ToolsContext);
	return useMemo(
		() => reactTranslate(translateIn<RegisteredKey<Group>>(t, namespace)),
		[t, namespace],
	);
}
