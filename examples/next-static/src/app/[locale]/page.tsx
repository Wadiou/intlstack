import { getI18n } from "../../i18n.ts";

export default async function Home() {
	const { t } = await getI18n();

	return (
		<>
			<h1>{t("home.title")}</h1>
			<p>{t("home.text")}</p>
		</>
	);
}
