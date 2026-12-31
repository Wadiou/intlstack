import { createCatalog, defineConfig } from "intlstack";
import { describe, expect, it, vi } from "vitest";

import { defineRouting } from "../routing/define-routing.ts";

describe("email rendering", () => {
	it("isolates email recipients while sharing a catalog across requests", async () => {
		const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
		const { server } = defineRouting({ config, prefix: "always" });
		const french = vi.fn<() => Promise<{ subject: string }>>(async () => ({
			subject: "Bonjour {name}",
		}));
		const catalog = createCatalog({
			config,
			messages: { en: { subject: "Hello {name}", footer: "Shop" }, fr: french },
		});

		async function email(path: string, name: string, timeZone: string) {
			const request = new Request(new URL(path, "https://shop.test"));
			const { locale } = await server.resolveRequest(request);
			const { t, format } = await catalog.forLocale(locale, { timeZone });
			const time = format.time(0, {
				hourCycle: "h23",
				hour: "2-digit",
				minute: "2-digit",
			});
			return [t("subject", { name }), time, t("footer")];
		}

		const emails = await Promise.all([
			email("/fr/orders", "Sam", "Asia/Tokyo"),
			email("/en/orders", "Alex", "UTC"),
			email("/fr/orders", "Lou", "UTC"),
		]);
		expect(emails).toStrictEqual([
			["Bonjour Sam", "09:00", "Shop"],
			["Hello Alex", "00:00", "Shop"],
			["Bonjour Lou", "00:00", "Shop"],
		]);
		expect(french).toHaveBeenCalledOnce();
	});
});
