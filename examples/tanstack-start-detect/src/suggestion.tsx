import { useLocale } from "@intlstack/tanstack-react";
import { useEffect, useState } from "react";

import { routing } from "./i18n.ts";

/** Written in the language that is suggested, because its messages are not downloaded yet. */
const texts = {
	en: {
		text: "This site is also in English.",
		yes: "English",
		no: "No, thanks",
	},
	fr: {
		text: "Ce site existe aussi en français.",
		yes: "Français",
		no: "Non, merci",
	},
	zh: { text: "本网站也有中文版。", yes: "中文", no: "不用了" },
};

/** Offers the language of the browser to a reader who has not chosen one yet. */
export function Suggestion() {
	const { locale, setLocale } = useLocale();
	const [suggested, setSuggested] = useState<typeof locale>();

	// Asked in the browser, after the page is shown, so it also works for a page from a cache.
	useEffect(() => {
		// { locale: "zh", suggested: "en" }, and undefined when the reader already chose, or the URL has a language.
		void routing.client
			.findLocale(window.location)
			.then((found) => setSuggested(found.suggested));
	}, [locale]);

	if (suggested === undefined) return null;
	const { text, yes, no } = texts[suggested];

	return (
		<section lang={suggested}>
			<p>{text}</p>
			<div className="row">
				<button onClick={() => setLocale(suggested)} type="button">
					{yes}
				</button>
				<button
					onClick={() => {
						// Saves "zh", so it is not suggested again on the next visit.
						void routing.client.changeLocale(window.location, locale);
						setSuggested(undefined);
					}}
					type="button"
				>
					{no}
				</button>
			</div>
		</section>
	);
}
