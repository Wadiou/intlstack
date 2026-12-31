"use client";

import { createI18n, I18nProvider } from "@intlstack/next";
import { type ReactNode, useMemo } from "react";

import type { AppTools } from "./i18n.ts";
import { config, routing } from "./routing.ts";

type Page = Pick<AppTools, "locale" | "messages">;

function createAppI18n({ locale, messages }: Page) {
	return createI18n({ config, locale, messages });
}

declare module "@intlstack/next" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}

/** Gives Client Components the locale and messages that the server sent. */
export function Providers(
	props: Page & { readonly now: number; readonly children: ReactNode },
) {
	const { children, locale, messages } = props;
	const i18n = useMemo(
		() => createAppI18n({ locale, messages }),
		[locale, messages],
	);

	return (
		<I18nProvider i18n={i18n} now={props.now} routing={routing}>
			{children}
		</I18nProvider>
	);
}
