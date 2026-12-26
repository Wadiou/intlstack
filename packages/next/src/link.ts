"use client";

import { IntlstackError, useLocale } from "@intlstack/react";
import NextLink from "next/link.js";
import {
	type ComponentProps,
	createElement,
	type ReactElement,
	useContext,
} from "react";

import { RoutingContext } from "./i18n-provider.ts";

/**
 * The `Link` of Next, which keeps the locale of the page. It has the same props.
 *
 * **Example** (On a French page)
 *
 * ```tsx
 * <Link href="/about">À propos</Link>; // goes to "/fr/about"
 * <Link href="https://other.com">Autre site</Link>; // stays as it is
 * ```
 *
 * @param props - The props of the `Link` of Next
 * @returns The link
 * @throws `NO_PROVIDER` outside an `I18nProvider`
 */
export function Link(props: ComponentProps<typeof NextLink>): ReactElement {
	const { href } = props;
	const { locale } = useLocale();
	const routing = useContext(RoutingContext);
	if (!routing) {
		throw new IntlstackError("NO_PROVIDER", { detail: "I18nProvider" });
	}

	// "/about" => "/fr/about". Another site or "#top" is not changed.
	const localize = (path: string) => routing.localizeUrl(path, locale);

	// A string, or an object such as { pathname: "/about", query: { page: 2 } }.
	const localizedHref =
		typeof href === "string"
			? localize(href)
			: { ...href, pathname: href.pathname && localize(href.pathname) };

	return createElement(NextLink, { ...props, href: localizedHref });
}
