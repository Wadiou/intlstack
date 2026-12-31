"use client";

import { useLocalizeUrl } from "@intlstack/react/adapter";
import NextLink from "next/link.js";
import { type ComponentProps, createElement, type ReactElement } from "react";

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
	const localize = useLocalizeUrl();
	let { href } = props;

	// URL fields are getters on the prototype, so spreading a URL loses its origin.
	if (href instanceof URL) href = href.toString();
	else if (typeof href === "string") href = localize(href);
	else if (
		href.pathname &&
		!href.protocol &&
		!href.host &&
		!href.hostname &&
		!href.slashes
	)
		href = { ...href, pathname: localize(href.pathname) };

	return createElement(NextLink, { ...props, href });
}
