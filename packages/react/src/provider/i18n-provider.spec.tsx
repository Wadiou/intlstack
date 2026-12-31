import { act, render, renderHook, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { checkout, createApp, en, fr } from "../../tests/app.ts";
import {
	createCatalog,
	createI18n,
	I18nProvider,
	useFormatter,
	useLocale,
	useTimeZone,
	useMessages,
	useTranslations,
} from "../index.ts";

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

function Status() {
	const { locale, pending } = useLocale();
	return <output>{pending ?? locale}</output>;
}

const titles = () =>
	screen.getAllByRole("heading").map((heading) => heading.textContent);

describe("sharing the active language", () => {
	it("subscribes once and shares the formatter across hooks", async () => {
		const app = createApp();
		// Strict Mode subscribes again after cleanup. Count live listeners.
		let active = 0;
		const subscribe: typeof app.subscribe = (listener) => {
			active += 1;
			const stop = app.subscribe(listener);
			return () => {
				active -= 1;
				stop();
			};
		};

		const i18n = { ...app, subscribe };
		const { result } = renderHook(
			() => ({
				first: useFormatter(),
				second: useFormatter(),
				locale: useLocale().locale,
				title: useTranslations()("title"),
			}),
			{
				wrapper: ({ children }) => (
					<I18nProvider i18n={i18n}>{children}</I18nProvider>
				),
			},
		);
		expect(result.current.first).toBe(result.current.second);
		const before = result.current.first;
		await act(async () => app.setLocale("fr"));
		expect(result.current.first).not.toBe(before);
		expect(result.current.first).toBe(result.current.second);
		expect(result.current).toMatchObject({ locale: "fr", title: "Boutique" });
		expect(active).toBe(1);
	});

	it("keeps pending updates local to components that read locale controls", async () => {
		const app = createApp({ french: async () => fr });
		const draws = vi.fn<() => void>();

		function Price() {
			const t = useTranslations();
			const format = useFormatter();
			useMessages();
			draws();
			return (
				<p>
					{t("title")} {format.number(5, "money")}
				</p>
			);
		}

		render(
			<I18nProvider i18n={app}>
				<Price />
				<Status />
			</I18nProvider>,
		);
		draws.mockClear();
		let change: Promise<void> | undefined;
		act(() => {
			change = app.setLocale("fr");
		});
		expect(screen.getByRole("status").textContent).toBe("fr");
		expect(draws).not.toHaveBeenCalled();
		expect(screen.getByRole("paragraph").textContent).toBe("Shop €5.00");
		await act(async () => change);
		expect(screen.getByRole("paragraph").textContent).toMatch(
			/^Boutique 5,00\s€$/u,
		);
	});

	it("keeps time zone controls stable when only the language changes", async () => {
		const i18n = createApp();
		const { result } = renderHook(useTimeZone, {
			wrapper: ({ children }) => (
				<I18nProvider i18n={i18n}>{children}</I18nProvider>
			),
		});
		const original = result.current;
		await act(async () => i18n.setLocale("fr"));
		expect(result.current).toBe(original);
		act(() => i18n.setTimeZone("Europe/Paris"));
		expect(result.current.timeZone).toBe("Europe/Paris");
	});

	it("updates mounted translations after a bundle arrives and keeps the root messages", async () => {
		const app = createApp();
		const { result } = renderHook(
			() => {
				const t = useTranslations("checkout");
				return {
					title: useTranslations()("title"),
					pay: t.has("pay") ? t("pay", { price: 5 }) : undefined,
					controls: useLocale(),
				};
			},
			{
				wrapper: ({ children }) => (
					<I18nProvider i18n={app}>{children}</I18nProvider>
				),
			},
		);
		const { controls } = result.current;
		expect(result.current.pay).toBeUndefined();
		await act(async () => {
			await app.addBundles({ checkout });
		});
		expect(result.current.controls).toBe(controls);
		expect(result.current).toMatchObject({ title: "Shop", pay: "Pay 5" });
		await act(async () => controls.setLocale("fr"));
		expect(result.current).toMatchObject({ title: "Boutique", pay: "Payer 5" });
	});

	it("keeps sibling providers independent when they share a catalog", async () => {
		const { config } = createApp();
		const source = vi.fn<() => Promise<typeof fr>>().mockResolvedValue(fr);
		const catalog = createCatalog({ config, messages: { en, fr: source } });
		const first = createI18n({ catalog });
		const second = createI18n({ catalog });
		render(
			<>
				<I18nProvider i18n={first}>
					<Title />
				</I18nProvider>
				<I18nProvider i18n={second}>
					<Title />
				</I18nProvider>
			</>,
		);
		await act(async () => first.setLocale("fr"));
		expect(titles()).toStrictEqual(["Boutique", "Shop"]);
		await act(async () => second.setLocale("fr"));
		expect(titles()).toStrictEqual(["Boutique", "Boutique"]);
		expect(source).toHaveBeenCalledOnce();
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
