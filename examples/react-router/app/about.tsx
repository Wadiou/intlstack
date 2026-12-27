import type { Route } from "./+types/about";
import { i18n } from "./i18n.server.ts";

const opened = new Date("2012-05-03T10:00:00Z");

/** The child loader shares the language of the root loader. */
export function loader({ context }: Route.LoaderArgs) {
	const { t, format } = context.get(i18n);
	return {
		title: t("about.title"),
		text: t("about.text", { opened: format.date(opened, "long") }),
	};
}

export default function About({ loaderData }: Route.ComponentProps) {
	return (
		<>
			<h1>{loaderData.title}</h1>
			<p>{loaderData.text}</p>
		</>
	);
}
