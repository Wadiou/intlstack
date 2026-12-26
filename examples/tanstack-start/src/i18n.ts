import {
	createCatalog,
	createI18n,
	defineConfig,
	defineRouting,
} from "@intlstack/tanstack-react";

import en from "./messages/en.json";

const config = defineConfig({
	locales: ["en", "fr", "ar"],
	defaultLocale: "en",
	timeZone: "Europe/Paris",
});

/** English has no prefix: "/about" and "/fr/about". */
export const routing = defineRouting({ config });

// The files are the same for every request. Concurrent readers share a download.
const catalog = createCatalog({
	config,
	messages: {
		en,
		fr: () => import("./messages/fr.json"),
		ar: () => import("./messages/ar.json"),
	},
});

/** Each router has its own language and subscriptions. */
export function createAppI18n() {
	return createI18n({ catalog });
}

declare module "@intlstack/tanstack-react" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}
