import { getI18n } from "../../../i18n.ts";
import { pageMetadata } from "../../../metadata.ts";

export const metadata = pageMetadata("/about");

const opened = new Date("2012-05-03T10:00:00Z");

export default async function About() {
	const { format, t } = await getI18n();

	return (
		<>
			<h1>{t("about.title")}</h1>
			<p>{t("about.text", { opened: format.date(opened, "long") })}</p>
		</>
	);
}
