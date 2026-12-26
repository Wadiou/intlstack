import {
	textDirection,
	useLocale,
	useTranslations,
} from "@intlstack/tanstack-react";
import {
	createRootRoute,
	HeadContent,
	Link,
	Outlet,
	Scripts,
} from "@tanstack/react-router";

import { Cart } from "../cart.tsx";
import { LanguagePicker } from "../language-picker.tsx";

import styles from "../styles.css?url";

export const Route = createRootRoute({
	component: Root,
	head: () => ({
		links: [{ href: styles, rel: "stylesheet" }],
		meta: [
			{ charSet: "utf-8" },
			{ content: "width=device-width, initial-scale=1", name: "viewport" },
			{ title: "intlstack with TanStack Start" },
		],
	}),
});

function Root() {
	const t = useTranslations();
	const { locale } = useLocale();

	return (
		<html dir={textDirection(locale)} lang={locale}>
			<head>
				<HeadContent />
			</head>
			<body>
				<main>
					<LanguagePicker />
					<nav className="row">
						<Link to="/">{t("home.title")}</Link>
						<Link to="/about">{t("about.title")}</Link>
					</nav>
					<Outlet />
					<Cart />
				</main>
				<Scripts />
			</body>
		</html>
	);
}
