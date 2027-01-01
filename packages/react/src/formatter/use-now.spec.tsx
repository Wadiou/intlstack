import { act, renderHook } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../../tests/app.ts";
import { I18nProvider, useNow } from "../index.ts";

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
