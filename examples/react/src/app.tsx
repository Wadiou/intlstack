import {
	textDirection,
	useFormatter,
	useLocale,
	useTranslations,
} from "@intlstack/react";
import { useEffect } from "react";

import { Cart } from "./cart.tsx";
import { LanguagePicker } from "./language-picker.tsx";

const updated = new Date("2026-12-22T10:00:00Z");
const now = new Date("2026-12-25T10:00:00Z");

export function App() {
	const t = useTranslations();
	const format = useFormatter();
	const { locale } = useLocale();

	useEffect(() => {
		document.documentElement.lang = locale;
		document.documentElement.dir = textDirection(locale);
	}, [locale]);

	return (
		<main>
			<LanguagePicker />
			<h1>{t("title")}</h1>
			<p className="quiet">
				{t("updated", { when: format.relativeTime(updated, now) })}
			</p>
			<Cart />
			<p className="quiet">
				{t.rich("terms", {
					b: (children) => <b>{children}</b>,
					link: (children) => <a href="#terms">{children}</a>,
				})}
			</p>
		</main>
	);
}
