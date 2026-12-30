import {
	createI18n,
	hasLocale,
	I18nProvider,
	NavLink,
	textDirection,
	useTranslations,
} from "@intlstack/react-router";
import { useMemo } from "react";
import {
	Links,
	Outlet,
	Scripts,
	ScrollRestoration,
	type ShouldRevalidateFunction,
} from "react-router";

import type { Route } from "./+types/root";
import { Cart } from "./cart.tsx";
import { i18n, localize } from "./i18n.server.ts";
import { LanguagePicker } from "./language-picker.tsx";
import { config, routing } from "./routing.ts";

import "./styles.css";

export const middleware = [localize];

// In a static build the root route stays matched even when the locale changes.
// Read the new page's prerendered root data alongside the child loader data.
export const shouldRevalidate: ShouldRevalidateFunction = ({
	currentUrl,
	nextUrl,
	defaultShouldRevalidate,
}) => currentUrl.pathname !== nextUrl.pathname || defaultShouldRevalidate;

export function loader({ context, params }: Route.LoaderArgs) {
	if (params.locale && !hasLocale(config.locales, params.locale)) {
		throw new Response("Not found", { status: 404 });
	}

	const { locale, messages } = context.get(i18n);
	return { locale, messages, now: Date.now() };
}

function createPage(data: ReturnType<typeof loader>) {
	return createI18n({ config, ...data });
}

declare module "@intlstack/react-router" {
	interface Register {
		i18n: ReturnType<typeof createPage>;
	}
}

function Menu() {
	const t = useTranslations();
	return (
		<nav className="row">
			<NavLink to="/">{t("home.title")}</NavLink>
			<NavLink to="/about">{t("about.title")}</NavLink>
		</nav>
	);
}

export default function App({ loaderData }: Route.ComponentProps) {
	const page = useMemo(() => createPage(loaderData), [loaderData]);
	return (
		<html dir={textDirection(page.locale)} lang={page.locale}>
			<head>
				<meta charSet="utf-8" />
				<meta content="width=device-width, initial-scale=1" name="viewport" />
				<title>intlstack with React Router</title>
				<Links />
			</head>
			<body>
				<I18nProvider i18n={page} now={loaderData.now} routing={routing}>
					<main>
						<LanguagePicker />
						<Menu />
						<Outlet />
						<Cart />
					</main>
				</I18nProvider>
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}
