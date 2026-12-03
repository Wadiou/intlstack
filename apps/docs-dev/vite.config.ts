import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import mdx from "fumadocs-mdx/vite";
import { defineConfig } from "vite";

import mdxConfig, { docs } from "./source.config";

export default defineConfig(() => ({
	server: {
		port: 5175,
		host: true,
	},
	plugins: [
		mdx({ docs, default: mdxConfig }),
		tailwindcss(),
		tanstackStart({
			srcDirectory: "src",
		}),
		// React Compiler: memoizes every component that follows the rules of React.
		react({ compiler: true }),
	],
	resolve: {
		tsconfigPaths: true,
	},
}));
