import { defineConfig, defineRouting } from "@intlstack/react-router";

export const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

export const routing = defineRouting({
	config,
	prefixes: { fr: "france" },
	pathnames: { "/about": { fr: "/a-propos" } },
});
