import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApp, en, fr } from "../../tests/app.ts";
import {
	I18nProvider,
	useMessages,
	useNow,
	useTranslations,
} from "../index.ts";

describe(useNow, () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("starts at server time and stops ticking on unmount", () => {
		vi.useFakeTimers();
		vi.setSystemTime(1000);
		const { result, unmount } = renderHook(() =>
			useNow({ now: new Date(0), updateInterval: 500 }),
		);
		expect(result.current.getTime()).toBe(0);
		act(() => {
			vi.advanceTimersByTime(500);
		});
		expect(result.current.getTime()).toBe(1500);
		unmount();
		expect(vi.getTimerCount()).toBe(0);
	});
});
describe(useMessages, () => {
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
