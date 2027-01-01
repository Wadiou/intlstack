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
	const localizeHref = (href: ComponentProps<typeof NextLink>["href"]) => {
		// URL fields are prototype getters. Spreading one would lose its origin.
		if (href instanceof URL) return href.toString();
		if (typeof href === "string") return localize(href);
		if (
			!href.pathname ||
			href.protocol ||
			href.host ||
			href.hostname ||
			href.slashes
		)
			return href;
		return { ...href, pathname: localize(href.pathname) };
	};

	return createElement(NextLink, {
		...props,
		href: localizeHref(props.href),
		as: props.as && localizeHref(props.as),
	});
}
