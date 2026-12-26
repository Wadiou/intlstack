import { i18nMiddleware } from "@intlstack/tanstack-react/start";
import { createStart } from "@tanstack/react-start";

import { routing } from "./i18n.ts";

export const startInstance = createStart(() => ({
	requestMiddleware: [i18nMiddleware(routing)],
}));
