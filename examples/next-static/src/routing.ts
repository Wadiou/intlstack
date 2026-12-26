import { defineConfig, defineRouting } from "@intlstack/next";

export const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

/** Each language has its own files, so each has a prefix: "/en/about" and "/fr/about". */
export const routing = defineRouting({ config, prefix: "always" });
