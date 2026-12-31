import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createApp } from "../../tests/app.ts";
import { I18nProvider, useFormatter } from "../index.ts";

describe(useFormatter, () => {
	it("writes values with the styles of the app, in the current language", async () => {
		const i18n = createApp();
		const { result } = renderHook(() => useFormatter(), {
			wrapper: ({ children }) => (
				<I18nProvider i18n={i18n}>{children}</I18nProvider>
			),
		});

		expect(result.current.number(5, "money")).toBe("€5.00");

		expect(result.current.displayName("fr", "language")).toBe("French");
		expect(result.current.number(5, "money", { currency: "USD" })).toBe(
			"$5.00",
		);

		await act(async () => i18n.setLocale("fr"));

		expect(result.current.displayName("fr", { type: "language" })).toBe(
			"français",
		);
		expect(result.current.number(5, "money")).toMatch(/^5,00\s€$/u);
	});

	it("updates ranges and parts when the provider changes language", async () => {
		const i18n = createApp();
		const { result } = renderHook(() => useFormatter(), {
			wrapper: ({ children }) => (
				<I18nProvider i18n={i18n}>{children}</I18nProvider>
			),
		});
		const items = ["A", "B"];
		const read = () => {
			const format = result.current;
			return {
				range: format.numberRange(3, 5, "money"),
				list: format.listToParts(items),
				relative: format.relativeTimeToParts(0, 120_000),
			};
		};

		const english = read();
		await act(async () => i18n.setLocale("fr"));
		const french = read();
		expect(french.range).not.toBe(english.range);
		expect(french.list).toStrictEqual(
			new Intl.ListFormat("fr").formatToParts(items),
		);
		expect(french.relative).toStrictEqual(
			new Intl.RelativeTimeFormat("fr").formatToParts(-2, "minute"),
		);
	});
});
