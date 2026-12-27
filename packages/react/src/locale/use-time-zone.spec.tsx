import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
	createI18n,
	defineConfig,
	I18nProvider,
	useFormatter,
	useTimeZone,
	useTranslations,
} from "../index.ts";

const at = new Date("2026-03-01T23:30:00Z");

function Page() {
	const t = useTranslations();
	const format = useFormatter();
	const { timeZone, setTimeZone } = useTimeZone();
	return (
		<>
			<output>{`${timeZone} | ${t("day" as never, { at } as never)} | ${format.date(at, "long")}`}</output>
			<button onClick={() => setTimeZone("America/New_York")} type="button">
				New York
			</button>
		</>
	);
}

const shown = () => screen.getByRole("status").textContent;

describe(useTimeZone, () => {
	it("gives the zone, and changes it for the texts and the formats", () => {
		const i18n = createI18n({
			config: defineConfig({ locales: ["en"], defaultLocale: "en" }),
			messages: { en: { day: "{at, date, long}" } },
			timeZone: "Asia/Tokyo",
		});
		render(
			<I18nProvider i18n={i18n as never}>
				<Page />
			</I18nProvider>,
		);
		expect(shown()).toBe("Asia/Tokyo | March 2, 2026 | March 2, 2026");

		act(() => {
			fireEvent.click(screen.getByRole("button"));
		});

		expect(shown()).toBe("America/New_York | March 1, 2026 | March 1, 2026");
	});
});
