import { setupI18n } from "@intlstack/tanstack-react";
import {
	createRootRoute,
	createRoute,
	createRouter,
} from "@tanstack/react-router";

import { i18n, routing } from "./i18n.ts";
import { About, Home, Layout } from "./pages.tsx";

const root = createRootRoute({ component: Layout });

/** The paths have no locale: "/about" also opens at "/fr/about". */
const routeTree = root.addChildren([
	createRoute({ component: Home, getParentRoute: () => root, path: "/" }),
	createRoute({ component: About, getParentRoute: () => root, path: "/about" }),
]);

export const router = createRouter({ routeTree });

setupI18n({ i18n, router, routing });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
