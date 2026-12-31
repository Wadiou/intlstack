import { Link, textDirection } from "@intlstack/next";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Cart } from "../../cart.tsx";
import { getI18n } from "../../i18n.ts";
import { LanguagePicker } from "../../language-picker.tsx";
import { Providers } from "../../providers.tsx";
import { config } from "../../routing.ts";

import "../../styles.css";

export const metadata: Metadata = { title: "intlstack with Next.js" };

/** Builds each page once for each language. */
export function generateStaticParams() {
	return config.locales.map((locale) => ({ locale }));
}

export default async function Layout({ children }: { children: ReactNode }) {
	const { locale, messages, t } = await getI18n();

	return (
		<html dir={textDirection(locale)} lang={locale}>
			<body>
				<Providers locale={locale} messages={messages} now={Date.now()}>
					<main>
						<LanguagePicker />
						<nav className="row">
							<Link href="/">{t("home.title")}</Link>
							<Link href="/about">{t("about.title")}</Link>
						</nav>
						{children}
						<Cart />
					</main>
				</Providers>
			</body>
		</html>
	);
}
