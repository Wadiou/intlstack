import {
	createI18n,
	hasLocale,
	I18nProvider,
	NavLink,
	textDirection,
	useTranslations,
} from "@intlstack/react-router";
import {
	Links,
	Outlet,
	replace,
	Scripts,
	ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import { Cart } from "./cart.tsx";
import { catalog, config, routing } from "./i18n.ts";
import { LanguagePicker } from "./language-picker.tsx";

import "./styles.css";

// React Router keeps the root mounted across languages. Resolve each new URL.
export function shouldRevalidate() {
	return true;
}

export async function clientLoader({
	request,
	params,
}: Route.ClientLoaderArgs) {
	if (params.locale && !hasLocale(config.locales, params.locale)) {
		throw new Response("Not found", { status: 404 });
	}

	const { locale, redirect } = await routing.client.resolveUrl(request.url);
	if (redirect) throw replace(redirect);

	// Wait for the lazy messages before rendering the new page.
	await catalog.forLocale(locale);
	return createI18n({ catalog, locale });
}

declare module "@intlstack/react-router" {
	interface Register {
		i18n: Awaited<ReturnType<typeof clientLoader>>;
	}
}

export function HydrateFallback() {
	return (
		<html lang="en">
			<head>
				<meta charSet="utf-8" />
				<title>intlstack</title>
			</head>
			<body>
				<main aria-busy="true">…</main>
				<Scripts />
			</body>
		</html>
	);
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

export default function App({ loaderData: page }: Route.ComponentProps) {
	return (
		<html dir={textDirection(page.locale)} lang={page.locale}>
			<head>
				<meta charSet="utf-8" />
				<meta content="width=device-width, initial-scale=1" name="viewport" />
				<title>intlstack with React Router SPA</title>
				<Links />
			</head>
			<body>
				<I18nProvider i18n={page} routing={routing}>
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
