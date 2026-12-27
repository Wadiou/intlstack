import { defineConfig, defineRouting } from "@intlstack/react-router";

export const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

/** English has no prefix: "/about" and "/fr/about". */
export const routing = defineRouting({ config });
