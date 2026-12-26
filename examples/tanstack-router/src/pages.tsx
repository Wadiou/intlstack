import {
	textDirection,
	useFormatter,
	useLocale,
	useTranslations,
} from "@intlstack/tanstack-react";
import { Link, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";

import { Cart } from "./cart.tsx";
import { LanguagePicker } from "./language-picker.tsx";

const opened = new Date("2012-05-03T10:00:00Z");

/** Around every page. */
export function Layout() {
	const t = useTranslations();
	const { locale } = useLocale();

	useEffect(() => {
		document.documentElement.lang = locale;
		document.documentElement.dir = textDirection(locale);
	}, [locale]);

	return (
		<main>
			<LanguagePicker />
			<nav className="row">
				<Link to="/">{t("home.title")}</Link>
				<Link to="/about">{t("about.title")}</Link>
			</nav>
			<Outlet />
			<Cart />
		</main>
	);
}

export function Home() {
	const t = useTranslations("home");

	return (
		<>
			<h1>{t("title")}</h1>
			<p>{t("text")}</p>
		</>
	);
}

export function About() {
	const t = useTranslations("about");
	const format = useFormatter();

	return (
		<>
			<h1>{t("title")}</h1>
			<p>{t("text", { opened: format.date(opened, "long") })}</p>
		</>
	);
}
