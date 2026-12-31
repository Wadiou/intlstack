import { act, renderHook } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApp, en, fr } from "../../tests/app.ts";
import {
	I18nProvider,
	useMessages,
	useNow,
	useTranslations,
} from "../index.ts";

/** Shows the exact clock sample rendered during hydration. */
function Clock({ updateInterval }: { updateInterval?: number }) {
	return (
		<span>{useNow(updateInterval ? { updateInterval } : {}).getTime()}</span>
	);
}

describe(useNow, () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("hydrates a bare useNow from the provider even when the browser clock differs", async () => {
		const i18n = createApp();
		const errors = vi.fn<() => void>();
		const container = document.createElement("div");

		const page = (now: number) => (
			<I18nProvider i18n={i18n} now={now}>
				<Clock />
			</I18nProvider>
		);
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(1000);
		const stamp = Date.now();
		container.innerHTML = renderToString(page(stamp));
		vi.setSystemTime(5000);
		const root = await act(async () =>
			hydrateRoot(container, page(stamp), { onRecoverableError: errors }),
		);
		expect(container.textContent).toBe("1000");
		expect(errors).not.toHaveBeenCalled();
		act(() => root.render(page(6000)));
		expect(container.textContent).toBe("6000");
		act(() => root.unmount());
	});

	it("refreshes a live prerendered clock after hydration before the first tick", async () => {
		vi.useFakeTimers();
		const errors = vi.fn<() => void>();
		const container = document.createElement("div");
		const page = (
			<I18nProvider i18n={createApp()} now={1000}>
				<Clock updateInterval={60_000} />
			</I18nProvider>
		);
		container.innerHTML = renderToString(page);
		expect(container.textContent).toBe("1000");
		vi.setSystemTime(90_000);
		const root = await act(async () =>
			hydrateRoot(container, page, { onRecoverableError: errors }),
		);
		expect(container.textContent).toBe("90000");
		expect(errors).not.toHaveBeenCalled();
		act(() => {
			vi.advanceTimersByTime(60_000);
		});
		expect(container.textContent).toBe("150000");
		act(() => root.unmount());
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
