import { describe, expect, it } from "vitest";

import { getRouter } from "../tests/get-router.ts";

describe("setupI18n in a browser", () => {
	it("starts in the locale of the HTML, and follows the next changes", async () => {
		const { i18n, router, write } = await getRouter({
			isServer: false,
			url: "/fr/about",
		});
		await router.options.hydrate?.({ app: { cart: 1 }, locale: "fr" } as never);
		expect(i18n.t("title")).toBe("Boutique");
		// The server already saved it.
		expect(write).not.toHaveBeenCalled();

		await i18n.setLocale("en");
		expect(router.history.location.href).toBe("/about");
		expect(write).toHaveBeenCalledExactlyOnceWith("en");
	});
});
