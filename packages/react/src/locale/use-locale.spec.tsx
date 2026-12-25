import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createApp, fr } from "../../tests/app.ts";
import { I18nProvider, useLocale, useTranslations } from "../index.ts";

const nothing = () => {};

function Page() {
	const t = useTranslations();
	const { locale, pending, setLocale } = useLocale();
	return (
		<>
			<h1>{t("title")}</h1>
			<output>{`${locale} ${pending ?? "ready"}`}</output>
			<button onClick={() => setLocale("fr")} type="button">
				Français
			</button>
		</>
	);
}

const shown = () => [
	screen.getByRole("heading").textContent,
	screen.getByRole("status").textContent,
];

describe(useLocale, () => {
	it("changes the language, and keeps the old texts while the new ones download", async () => {
		let finish = nothing;
		// oxlint-disable-next-line promise/avoid-new -- only a new promise can be ended from outside
		const answer = new Promise<typeof fr>((resolve) => {
			finish = () => resolve(fr);
		});
		render(
			<I18nProvider i18n={createApp({ french: () => answer })}>
				<Page />
			</I18nProvider>,
		);

		expect(shown()).toStrictEqual(["Shop", "en ready"]);

		fireEvent.click(screen.getByRole("button"));

		expect(shown()).toStrictEqual(["Shop", "en fr"]);

		await act(async () => finish());

		expect(shown()).toStrictEqual(["Boutique", "fr ready"]);
	});

	it("keeps the language when the download fails", async () => {
		const onError = vi.fn<() => void>();
		const i18n = createApp({
			french: async () => {
				throw new Error("offline");
			},
			onError,
		});
		render(
			<I18nProvider i18n={i18n}>
				<Page />
			</I18nProvider>,
		);
		await act(async () => {
			fireEvent.click(screen.getByRole("button"));
		});

		expect(shown()).toStrictEqual(["Shop", "en ready"]);
		expect(onError).toHaveBeenCalledOnce();
	});
});
