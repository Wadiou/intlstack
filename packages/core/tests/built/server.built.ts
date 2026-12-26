import { AsyncLocalStorage } from "node:async_hooks";

import { expect, it, vi } from "vitest";

import type * as Library from "../../src/index.ts";

// Resolve the installed entry point only after the build.
const name = "intlstack";
const { createCatalog, defineConfig }: typeof Library = await import(name);
const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const instant = new Date("2026-01-01T23:30:00Z");

it("keeps a fixed reader in the app's async request context", async () => {
	const french = vi.fn(async () => ({
		saved: "Enregistré le {day, date, short}",
	}));
	const catalog = createCatalog({
		config,
		messages: { en: { saved: "Saved on {day, date, short}" }, fr: french },
	});
	const requests = new AsyncLocalStorage<
		Awaited<ReturnType<typeof catalog.forLocale>>
	>();

	// The service reads the request context after yielding to other handlers.
	async function save() {
		await Promise.resolve();
		const reader = requests.getStore();
		if (!reader) throw new Error("Missing request");
		return [
			reader.t("saved", { day: instant }),
			reader.format.date(instant, "short"),
		];
	}

	async function handle(locale: "en" | "fr", timeZone: string) {
		const reader = await catalog.forLocale(locale, { timeZone });
		return requests.run(reader, save);
	}

	const responses = await Promise.all([
		handle("fr", "Asia/Tokyo"),
		handle("en", "America/New_York"),
		handle("fr", "America/New_York"),
	]);

	expect(responses).toStrictEqual([
		["Enregistré le 02/01/2026", "02/01/2026"],
		["Saved on 1/1/26", "1/1/26"],
		["Enregistré le 01/01/2026", "01/01/2026"],
	]);
	expect(french).toHaveBeenCalledOnce();
	expect(requests.getStore()).toBeUndefined();
});

it("renders each email for its recipient independently of the initiating request", async () => {
	const api = createCatalog({
		config,
		messages: { en: { sent: "Sent" }, fr: { sent: "Envoyé" } },
	});
	const emails = createCatalog({
		config,
		messages: {
			en: { invite: { subject: "Invitation", body: "Hello {name}" } },
			fr: { invite: { subject: "Bienvenue", body: "Bonjour {name}" } },
		},
	});

	async function render(locale: "en" | "fr", recipient: string) {
		const { t } = emails.forLocale(locale);
		const body = t("invite.body", { name: recipient });
		await Promise.resolve();
		return { body, subject: t("invite.subject") };
	}

	const request = api.forLocale("fr");
	const jobs = await Promise.all([render("fr", "Alex"), render("en", "Sam")]);
	expect(jobs).toStrictEqual([
		{ body: "Bonjour Alex", subject: "Bienvenue" },
		{ body: "Hello Sam", subject: "Invitation" },
	]);
	expect(request.t("sent")).toBe("Envoyé");
});
