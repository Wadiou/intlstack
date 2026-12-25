import "./styles.css";
import { I18nProvider } from "@intlstack/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./app.tsx";
import { i18n } from "./i18n.ts";

const root = document.querySelector("#root");
if (root) {
	createRoot(root).render(
		<StrictMode>
			<I18nProvider i18n={i18n}>
				<App />
			</I18nProvider>
		</StrictMode>,
	);
}
