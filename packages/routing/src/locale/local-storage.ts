import type { PersistClient } from "./locale.types.ts";

/** The browser. Its storage keeps texts by key, and gives null for one it does not have. */
declare const window: {
	readonly localStorage: {
		readonly getItem: (key: string) => string | null;
		readonly setItem: (key: string, value: string) => void;
	};
};

/**
 * Settings of the storage.
 *
 * **Example** (A key that is already there)
 *
 * ```ts
 * const settings: LocalStorageSettings = { key: "lang" };
 * ```
 */
export type LocalStorageSettings = {
	/** The key of the language. `LOCALE` by default. */
	readonly key?: string;
};

/**
 * Saves the language a reader chose in the storage of the browser. For an app without a server.
 *
 * **Details**
 *
 * A server cannot read this storage. An app that has one needs `cookie()`, or the first page is in the wrong language.
 *
 * **Example** (An app that only runs in the browser)
 *
 * ```ts
 * const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
 * const routing = defineRouting({ config, persist: [localStorage()] });
 * ```
 *
 * @param settings - What the app wants to change
 * @returns The place, for `persist`
 */
export function localStorage(settings: LocalStorageSettings = {}): {
	readonly server: false;
	readonly client: PersistClient;
} {
	const { key = "LOCALE" } = settings;
	return {
		// It only exists in a browser.
		server: false,
		client: {
			// "fr", or undefined when nothing was saved.
			read: () => window.localStorage.getItem(key) ?? undefined,
			write: (locale) => window.localStorage.setItem(key, locale),
		},
	};
}
