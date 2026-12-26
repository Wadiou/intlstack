import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		tanstackStart({
			// Builds the home page of each language, then every page they link to: "/fr" => "/fr/about"
			pages: [{ path: "/" }, { path: "/fr" }, { path: "/ar" }],
			// "/fr/about" is the file "fr/about.html". By default, it would be "fr/about/index.html".
			prerender: { autoSubfolderIndex: false, crawlLinks: true, enabled: true },
		}),
		react(),
	],
	server: { port: 5183 },
});
