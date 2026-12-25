import { act, render, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../tests/app.ts";
import { I18nProvider, useLocale, useTranslations } from "../index.ts";

function Title() {
	const t = useTranslations();
	return <h1>{t("title")}</h1>;
}

function Reader() {
	const { setLocale } = useLocale();
	useLayoutEffect(() => {
		setLocale("fr");
	}, [setLocale]);
	return <Title />;
}

describe("the provider", () => {
	it("gives its language to what is inside it", () => {
		render(
			<I18nProvider i18n={createApp({ locale: "fr" })}>
				<Title />
			</I18nProvider>,
		);

		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("is needed by the hooks, which say so", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});

		expect(() => render(<Title />)).toThrow(
			expect.objectContaining({ code: "NO_PROVIDER" }),
		);
	});

	it("can be given another state", () => {
		const { rerender } = render(
			<I18nProvider i18n={createApp()}>
				<Title />
			</I18nProvider>,
		);
		rerender(
			<I18nProvider i18n={createApp({ locale: "fr" })}>
				<Title />
			</I18nProvider>,
		);

		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("shows a change made while the app was first rendered", () => {
		render(
			<I18nProvider i18n={createApp()}>
				<Reader />
			</I18nProvider>,
		);

		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("stops listening when the app is gone", () => {
		const i18n = createApp();
		const stop = vi.fn<() => void>();
		let listening = 0;
		const watched = {
			...i18n,
			subscribe: (listener: () => void) => {
				const end = i18n.subscribe(listener);
				listening += 1;
				return () => {
					end();
					stop();
				};
			},
		};
		const { unmount } = render(
			<I18nProvider i18n={watched}>
				<Title />
			</I18nProvider>,
		);
		unmount();

		expect(listening).toBeGreaterThan(0);
		expect(stop).toHaveBeenCalledTimes(listening);
	});
});

const french = createApp({ locale: "fr" });

function FrenchApp() {
	return (
		<I18nProvider i18n={french}>
			<Title />
		</I18nProvider>
	);
}

describe("on a server", () => {
	it("renders the texts, and the browser takes over without a difference", async () => {
		const problems = vi.spyOn(console, "error").mockImplementation(() => {});
		const container = document.createElement("div");
		container.innerHTML = renderToString(<FrenchApp />);

		expect(container.textContent).toBe("Boutique");

		const root = await act(async () => hydrateRoot(container, <FrenchApp />));

		expect(container.textContent).toBe("Boutique");
		expect(problems).not.toHaveBeenCalled();

		act(() => root.unmount());
	});
});
