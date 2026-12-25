import { afterEach, describe, expect, it, vi } from "vitest";

import type { Behaviour } from "./config.types.ts";
import { readerTimeZone } from "./reader-time-zone.ts";

const setup = () => ({
	timeZone: "UTC" as const,
	onError: vi.fn<Behaviour["onError"]>(),
});

describe(readerTimeZone, () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("asks Intl about a name only once, because it is slow", () => {
		const config = setup();
		const asked = vi.spyOn(Intl, "DateTimeFormat");
		const reader = { locale: "en", timeZone: "Asia/Tokyo" };

		expect(readerTimeZone(config, reader)).toBe("Asia/Tokyo");
		expect(readerTimeZone(config, reader)).toBe("Asia/Tokyo");
		expect(asked).toHaveBeenCalledOnce();
	});

	it("does not remember a wrong name, and reports it each time", () => {
		const config = setup();
		const reader = { locale: "en", timeZone: "Nope" };

		expect(readerTimeZone(config, reader)).toBe("UTC");
		expect(readerTimeZone(config, reader)).toBe("UTC");
		expect(config.onError).toHaveBeenCalledTimes(2);
	});
});
