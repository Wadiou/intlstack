import {
	cookie,
	createI18n,
	defineConfig,
	defineRouting,
} from "@intlstack/tanstack-react";

import zh from "./messages/zh.json";

const config = defineConfig({
	locales: ["zh", "en", "fr"],
	defaultLocale: "zh",
	timeZone: "Europe/Paris",
});

export const routing = defineRouting({
	config,
	// A new reader stays in Chinese, and their own language is only suggested. By default, they are sent to it.
	firstVisit: "suggest",
	// Its own cookie, because all the demos share the ones of localhost.
	persist: [cookie({ name: "DETECT_LOCALE" })],
});

/** A function, because the server needs a new one for each request. The other languages are only downloaded when they are needed. */
export function createAppI18n() {
	return createI18n({
		config,
		messages: {
			zh,
			en: () => import("./messages/en.json"),
			fr: () => import("./messages/fr.json"),
		},
	});
}

declare module "@intlstack/tanstack-react" {
	interface Register {
		i18n: ReturnType<typeof createAppI18n>;
	}
}
