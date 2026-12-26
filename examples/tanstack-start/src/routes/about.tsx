import { useFormatter, useTranslations } from "@intlstack/tanstack-react";
import { createFileRoute } from "@tanstack/react-router";

const opened = new Date("2012-05-03T10:00:00Z");

export const Route = createFileRoute("/about")({ component: About });

function About() {
	const t = useTranslations("about");
	const format = useFormatter();

	return (
		<>
			<h1>{t("title")}</h1>
			<p>{t("text", { opened: format.date(opened, "long") })}</p>
		</>
	);
}
