import { setupI18n } from "@intlstack/tanstack-react/start";
import { createRouter } from "@tanstack/react-router";

import { createAppI18n, routing } from "./i18n.ts";
import { routeTree } from "./routeTree.gen.ts";

export async function getRouter() {
	const router = createRouter({ routeTree });

	await setupI18n({ i18n: createAppI18n(), router, routing });

	return router;
}
