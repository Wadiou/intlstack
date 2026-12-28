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
});
