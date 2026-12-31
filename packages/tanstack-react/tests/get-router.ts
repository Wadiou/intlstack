import { custom, defineRouting } from "@intlstack/routing";
import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
} from "@tanstack/react-router";
import { vi } from "vitest";

import type { MessageSource } from "../src/index.ts";
import { setupI18n } from "../src/start.ts";
import { config, createAppI18n } from "./app.ts";

type App = {
	readonly i18n?: ReturnType<typeof createAppI18n>;
	readonly isServer: boolean;
	readonly hydrate?: () => Promise<void>;
	readonly french?: MessageSource | undefined;
	readonly url?: string | undefined;
	/** The locale that the reader saved before. */
	readonly saved?: string;
};

/** What an app with Start writes in `getRouter`. It has its own data, and saves the locale with `write`. */
export async function getRouter({
	french,
	hydrate,
	i18n = createAppI18n(french),
	isServer,
	saved,
	url = "/",
}: App) {
	const write = vi.fn<(locale: string) => void>();
	const place = custom({
		client: { read: () => saved, write },
		server: false,
	});
	const router = createRouter({
		hydrate,
		dehydrate: () => ({ cart: 1 }),
		history: createMemoryHistory({ initialEntries: [url] }),
		isServer,
		routeTree: createRootRoute(),
	});
	await setupI18n({
		i18n,
		router,
		routing: defineRouting({ config, persist: [place] }),
	});
	return { i18n, router, write };
}
