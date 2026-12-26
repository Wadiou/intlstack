"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { routing } from "../../routing.ts";

/** The page of "/". No server can choose the language, so the browser does: "/" => "/fr" */
export default function Start() {
	const router = useRouter();

	useEffect(() => {
		const open = async () => {
			// The saved language, or the one of the browser.
			const { locale } = await routing.client.findLocale("/");
			router.replace(routing.localizeUrl("/", locale));
		};
		void open();
	}, [router]);

	// Without JavaScript, the reader can still choose.
	return (
		<noscript>
			<a href="/en">English</a> <a href="/fr">Français</a>{" "}
			<a href="/ar">العربية</a>
		</noscript>
	);
}
