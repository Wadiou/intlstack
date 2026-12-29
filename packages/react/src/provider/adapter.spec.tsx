import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../tests/app.ts";
import { useLocale, useTranslations } from "../index.ts";
import { PageProvider, useLocalizeUrl } from "./adapter.ts";

const localizeUrl = (path: string, locale: string) => `/${locale}${path}`;

describe(PageProvider, () => {
	it("routes locale requests while the original store supplies live snapshots", async () => {
		const i18n = createApp();
		const setLocale = vi
			.fn<typeof i18n.setLocale>()
			.mockResolvedValue(undefined);
		const { result } = renderHook(
			() => ({
				controls: useLocale(),
				title: useTranslations()("title"),
				link: useLocalizeUrl()("/cart"),
			}),
			{
				wrapper: ({ children }: { readonly children: ReactNode }) => (
					<PageProvider
						i18n={i18n}
						setLocale={setLocale}
						localizeUrl={localizeUrl}
					>
						{children}
					</PageProvider>
				),
			},
		);
		await act(async () => result.current.controls.setLocale("fr"));
		expect(setLocale).toHaveBeenCalledExactlyOnceWith("fr");
		expect(result.current.title).toBe("Shop");
		expect(result.current.link).toBe("/en/cart");
		await act(async () => i18n.setLocale("fr"));
		expect(result.current.title).toBe("Boutique");
		expect(result.current.link).toBe("/fr/cart");
	});
});
