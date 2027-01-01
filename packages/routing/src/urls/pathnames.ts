import { IntlstackError } from "intlstack";

import type { Prefixes } from "./prefixes.ts";

/** A canonical route and the names it uses in other languages. */
export type Pathnames<Locale extends string> = Readonly<
	Record<`/${string}`, Readonly<Partial<Record<Locale, string>>>>
>;

/**
 * Replace the longest matching route on a segment boundary. Keep dynamic children verbatim.
 * @param path - Path without the locale, query or fragment
 * @param routes - Public to internal paths or the reverse
 * @returns The matching path with the original suffix
 */
function translate(path: string, routes: ReadonlyMap<string, string>): string {
	let end = path.length;
	while (end > 0) {
		const replacement = routes.get(path.slice(0, end));
		if (replacement) return replacement + path.slice(end);
		end = path.lastIndexOf("/", end - 1);
	}

	return path;
}

/**
 * Build both indexes at configuration time. A public name must be unambiguous without a prefix.
 * @param paths - Localized route names
 * @param locales - Supported locales
 * @param prefixes - Reserved first segments
 * @returns Both directions of the translation
 */
export function createPathnames<Locale extends string>(
	paths: Pathnames<Locale>,
	locales: readonly Locale[],
	prefixes: Prefixes<Locale>,
) {
	const reverse = new Map<string, string>();
	const forward = new Map<Locale, Map<string, string>>();
	const normalize = (path: string) => {
		if (
			!path.startsWith("/") ||
			path.endsWith("/") ||
			path.includes("//") ||
			/[?#\\%]|\/\.{1,2}(?:\/|$)/u.test(path) ||
			prefixes.localeOf(path.split("/")[1] ?? "")
		)
			throw new IntlstackError("INVALID_VALUE", { detail: path });
		return path.split("/").map(encodeURIComponent).join("/");
	};

	for (const locale of locales) {
		const names = new Map<string, string>();
		forward.set(locale, names);
		for (const [route, translations] of Object.entries(paths)) {
			const internal = normalize(route);
			const publicPath = normalize(translations[locale] ?? route);
			for (const key of [internal, publicPath]) {
				const previous = reverse.get(key);
				if (previous && previous !== internal)
					throw new IntlstackError("INVALID_VALUE", { detail: key });
				reverse.set(key, internal);
			}

			// An explicit identity translation stops a parent rule from rewriting this child.
			if (translations[locale] !== undefined) names.set(internal, publicPath);
		}
	}

	return {
		canonical: (path: string) => translate(path, reverse),
		localize: (path: string, locale: Locale) => {
			const names = forward.get(locale);
			return names ? translate(path, names) : path;
		},
	};
}
