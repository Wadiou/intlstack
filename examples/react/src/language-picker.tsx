import { useLocale, useTranslations } from "@intlstack/react";

const languages = [
	{ locale: "en", name: "English" },
	{ locale: "fr", name: "Français" },
	{ locale: "ar", name: "العربية" },
] as const;

export function LanguagePicker() {
	const t = useTranslations();
	const { locale: current, pending, setLocale } = useLocale();

	return (
		<nav className="row">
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
			{pending ? <span className="quiet">{t("loading")}</span> : null}
		</nav>
	);
}
