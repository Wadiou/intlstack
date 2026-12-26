import {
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

/** A function, because the server needs a new one for each request. The other languages are only downloaded when they are needed. */
export function createAppI18n() {
	return createI18n({
		config,
		messages: {
			en,
			fr: () => import("./messages/fr.json"),
			ar: () => import("./messages/ar.json"),
		},
	});
}

declare module "@intlstack/tanstack-react" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}
