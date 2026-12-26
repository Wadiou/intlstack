import { useTranslations } from "@intlstack/tanstack-react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
	const t = useTranslations("home");

	return (
		<>
			<h1>{t("title")}</h1>
			<p>{t("text")}</p>
		</>
	);
}
