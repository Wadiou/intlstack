import { useLocalizeUrl } from "@intlstack/react/adapter";
import {
	type ComponentProps,
	createElement,
	type ReactElement,
	useCallback,
} from "react";
import {
	Link as RouterLink,
	NavLink as RouterNavLink,
	type NavigateFunction,
	type NavigateOptions,
	type To,
	useNavigate as useRouterNavigate,
} from "react-router";

/**
 * Localizes only app paths. React Router resolves relative links and adds its basename.
 *
 * @returns A function that preserves both forms of React Router's `to` prop
 */
function useLocalizeTo(): (to: To) => To {
	const localize = useLocalizeUrl();
	return useCallback(
		(to: To) => {
			if (typeof to === "string") return localize(to);
			return to.pathname ? { ...to, pathname: localize(to.pathname) } : to;
		},
		[localize],
	);
}

/**
 * A React Router link that keeps the page's language.
 *
 * @param props - The same props as React Router's Link
 * @returns A localized link
 */
export function Link(props: ComponentProps<typeof RouterLink>): ReactElement {
	const localize = useLocalizeTo();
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
	const localize = useLocalizeTo();
	const to = localize(props.to);
	const path = typeof to === "string" ? to.split(/[?#]/u, 1)[0] : to.pathname;
	// Compare destinations so an already prefixed home link keeps exact matching too.
	return createElement(RouterNavLink, {
		...props,
		to,
		end: props.end ?? path === localize("/"),
	});
}

/**
 * Navigates within the current language. History deltas pass through unchanged.
 *
 * @returns React Router's navigate function with localized destinations
 */
export function useNavigate(): NavigateFunction {
	const navigate = useRouterNavigate();
	const localize = useLocalizeTo();
	return useCallback(
		(to: To | number, options?: NavigateOptions) =>
			typeof to === "number" ? navigate(to) : navigate(localize(to), options),
		[localize, navigate],
	);
}
