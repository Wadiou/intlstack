"use client";

import { useLocale } from "@intlstack/next";

const languages = [
	{ locale: "en", name: "English" },
	{ locale: "fr", name: "Français" },
	{ locale: "ar", name: "العربية" },
] as const;

export function LanguagePicker() {
	const { locale: current, setLocale } = useLocale();

	return (
		<div className="row">
			{languages.map(({ locale, name }) => (
				<button
					aria-pressed={locale === current}
					key={locale}
					lang={locale}
					onClick={() => setLocale(locale)}
					type="button"
				>
					{name}
				</button>
			))}
		</div>
	);
}
