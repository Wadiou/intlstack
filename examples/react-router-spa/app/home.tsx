import { useTranslations } from "@intlstack/react-router";

export default function Home() {
	const t = useTranslations("home");
	return (
		<>
			<h1>{t("title")}</h1>
			<p>{t("text")}</p>
		</>
	);
}
