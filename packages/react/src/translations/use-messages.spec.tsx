import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createApp, en, fr } from "../../tests/app.ts";
import { I18nProvider, useMessages, useTranslations } from "../index.ts";

describe(useMessages, () => {
	it("fills missing groups and individual keys without replacing localized text", () => {
		const app = createApp({
			locale: "fr",
			french: { title: "", cart: { items: fr.cart.items } },
		});
		const { result } = renderHook(useMessages, {
			wrapper: ({ children }) => (
				<I18nProvider i18n={app}>{children}</I18nProvider>
			),
		});
		expect(result.current).toStrictEqual({
			title: "",
			cart: { items: fr.cart.items, total: en.cart.total },
			terms: en.terms,
		});
		expect(result.current).toBe(app.getSnapshot().messages);
	});

	it("follows the active locale and preserves raw ICU in groups", async () => {
		const app = createApp();
		const { result } = renderHook(
			() => ({
				tree: useMessages(),
				raw: useTranslations("cart").raw("items"),
			}),
			{
				wrapper: ({ children }) => (
					<I18nProvider i18n={app}>{children}</I18nProvider>
				),
			},
		);
		expect(result.current.tree).toBe(en);
		expect(result.current.raw).toBe(en.cart.items);
		await act(() => app.setLocale("fr"));
		expect(result.current.tree).toBe(fr);
		expect(result.current.raw).toBe(fr.cart.items);
	});
});
