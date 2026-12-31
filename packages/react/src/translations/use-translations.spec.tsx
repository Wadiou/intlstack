import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../tests/app.ts";
import { I18nProvider, useTranslations } from "../index.ts";

function within(i18n = createApp()) {
	return ({ children }: { children: ReactNode }) => (
		<I18nProvider i18n={i18n}>{children}</I18nProvider>
	);
}

const tags = {
	b: (children: ReactNode) => <b>{children}</b>,
	link: (children: ReactNode) => <a href="/terms">{children}</a>,
};

function Terms() {
	const t = useTranslations();
	return <p>{t.rich("terms", { ...tags, name: "Sam" })}</p>;
}

describe(useTranslations, () => {
	it("gives the texts, and follows the language", async () => {
		const i18n = createApp();
		const { result } = renderHook(() => useTranslations(), {
			wrapper: within(i18n),
		});

		expect(result.current("cart.items", { count: 2 })).toBe("2 items");

		await act(async () => i18n.setLocale("fr"));

		expect(result.current("cart.items", { count: 2 })).toBe("2 articles");
	});

	it("looks in a group", () => {
		const { result } = renderHook(() => useTranslations("cart.total"), {
			wrapper: within(),
		});

		expect(result.current("label")).toBe("Total");
		expect(result.current.has("label")).toBeTruthy();
		expect(result.current.has("title")).toBeFalsy();
	});

	it("gives the same function until the language changes, so an effect can depend on it", async () => {
		const i18n = createApp();
		const { rerender, result } = renderHook(() => useTranslations("cart"), {
			wrapper: within(i18n),
		});
		const before = result.current;
		rerender();

		expect(result.current).toBe(before);

		await act(async () => i18n.setLocale("fr"));

		expect(result.current).not.toBe(before);
	});
});

describe("t.rich", () => {
	it("puts elements in a text, without a warning about keys", () => {
		const problems = vi.spyOn(console, "error").mockImplementation(() => {});
		render(<Terms />, { wrapper: within() });

		expect(screen.getByRole("link").parentElement?.innerHTML).toBe(
			'Read <a href="/terms">the <b>terms</b></a>, Sam',
		);
		expect(problems).not.toHaveBeenCalled();
	});

	it("shows the text of `onMissing` on a problem", () => {
		const onError = vi.fn<() => void>();
		const { result } = renderHook(() => useTranslations(), {
			wrapper: within(createApp({ onError })),
		});
		// @ts-expect-error Missing tag renderers exercise the runtime fallback for untyped callers.
		render(<p role="note">{result.current.rich("terms", { name: "Sam" })}</p>);

		expect(screen.getByRole("note").textContent).toBe("terms");
		expect(onError).toHaveBeenCalledOnce();
	});
});
