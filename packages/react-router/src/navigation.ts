import { IntlstackError, useLocale } from "@intlstack/react";
import {
	type ComponentProps,
	createElement,
	type ReactElement,
	useCallback,
	useContext,
} from "react";
import {
	Link as RouterLink,
	NavLink as RouterNavLink,
	type NavigateFunction,
	type NavigateOptions,
	type To,
	useNavigate as useRouterNavigate,
} from "react-router";

import { RoutingContext } from "./i18n-provider.ts";

/**
 * Localizes only app paths. React Router resolves relative links and adds its basename.
 *
 * @returns A function that preserves both forms of React Router's `to` prop
 */
function useLocalize(): (to: To) => To {
	const routing = useContext(RoutingContext);
	const { locale } = useLocale();
	return useCallback(
		(to: To) => {
			if (!routing) {
				throw new IntlstackError("NO_PROVIDER", { detail: "I18nProvider" });
			}

			if (typeof to === "string") return routing.localizeUrl(to, locale);
			return to.pathname
				? { ...to, pathname: routing.localizeUrl(to.pathname, locale) }
				: to;
		},
		[locale, routing],
	);
}

/**
 * A React Router link that keeps the page's language.
 *
 * @param props - The same props as React Router's Link
 * @returns A localized link
 */
export function Link(props: ComponentProps<typeof RouterLink>): ReactElement {
	const localize = useLocalize();
	return createElement(RouterLink, { ...props, to: localize(props.to) });
}

/**
 * Matches the localized destination for active and pending styles.
 *
 * @param props - The same props as React Router's NavLink
 * @returns A localized navigation link
 */
export function NavLink(
	props: ComponentProps<typeof RouterNavLink>,
): ReactElement {
	const localize = useLocalize();
	const path = typeof props.to === "string" ? props.to : props.to.pathname;
	// React Router treats "/" as an exact match. Keep that behavior when it becomes "/fr".
	return createElement(RouterNavLink, {
		...props,
		to: localize(props.to),
		end: props.end ?? /^\/(?:[?#]|$)/u.test(path ?? ""),
	});
}

/**
 * Navigates within the current language. History deltas pass through unchanged.
 *
 * @returns React Router's navigate function with localized destinations
 */
export function useNavigate(): NavigateFunction {
	const navigate = useRouterNavigate();
	const localize = useLocalize();
	return useCallback(
		(to: To | number, options?: NavigateOptions) =>
			typeof to === "number" ? navigate(to) : navigate(localize(to), options),
		[localize, navigate],
	);
}
