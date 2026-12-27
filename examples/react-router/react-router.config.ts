import type { Config } from "@react-router/dev/config";

import { config, routing } from "./app/routing.ts";

const prerender = process.env.PRERENDER === "true";

export default {
	future: { v8_middleware: true },
	ssr: !prerender,
	buildDirectory: prerender ? "build/static" : "build",
	prerender: prerender
		? config.locales.flatMap((locale) =>
				["/", "/about"].map((path) => routing.localizeUrl(path, locale)),
			)
		: false,
} satisfies Config;
