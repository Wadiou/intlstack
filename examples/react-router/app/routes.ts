import { route, type RouteConfig } from "@react-router/dev/routes";

import { config, routing } from "./routing.ts";

// React Router matches before middleware runs. Register the same URLs our links use.
export default config.locales.flatMap((locale) => [
	route(routing.localizeUrl("/", locale), "home.tsx", { id: `home-${locale}` }),
	route(routing.localizeUrl("/about", locale), "about.tsx", {
		id: `about-${locale}`,
	}),
]) satisfies RouteConfig;
