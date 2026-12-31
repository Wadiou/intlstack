import type { RouterHistory } from "@tanstack/react-router";

import type { SetupI18nOptions } from "./setup-i18n.ts";
import { getCurrentUrl, refreshLinks, replaceCurrentUrl } from "./utils.ts";

/**
 * Puts the current locale in the current URL, when it has another one.
 *
 * **Example** (The locale is `fr`)
 *
 * ```ts
 * localizeCurrentUrl({ router, i18n, routing }); // "/about?page=2" => "/fr/about?page=2"
 * ```
 *
 * @internal
 * @param options - The router, i18n and routing
 */
function localizeCurrentUrl(options: SetupI18nOptions): void {
	const { i18n, router, routing } = options;

	const url = getCurrentUrl(router);
	if (!url) return;

	// "/about?page=2" => { locale: undefined, path: "/about?page=2" }
	const { locale, path } = routing.delocalizeUrl(url);

	// "/en/about" already says "en". It is not always changed to "/about", because the locale could be lost.
	if (locale === i18n.locale) return;

	// "/fr/about?page=2"
	const localizedUrl = routing.localizeUrl(path, i18n.locale);
	if (localizedUrl !== url) replaceCurrentUrl(router, localizedUrl);
}

/**
 * Finds the locale when the app opens, saves it if needed, loads its messages and corrects the URL. Browser only.
 *
 * **Example** (Saved locale is `fr`, current URL is `/about`)
 *
 * ```ts
 * await initLocale({ router, i18n, routing });
 *
 * i18n.locale; // => "fr"
 * window.location.pathname; // => "/fr/about"
 * ```
 *
 * **Example** (Saved locale is `fr`, current URL is `/en/about`)
 *
 * ```ts
 * await initLocale({ router, i18n, routing });
 *
 * i18n.locale; // => "en", and "en" is saved
 * window.location.pathname; // => "/about"
 * ```
 *
 * @internal
 * @param options - The router, i18n and routing
 * @returns Resolves when all of it is done. Never rejects.
 */
export async function initLocale(options: SetupI18nOptions): Promise<void> {
	const { i18n, router, routing } = options;

	// A static page is already interactive. Navigation can happen during either await.
	const origin = typeof window === "undefined" ? "" : window.location.origin;
	while (true) {
		const url = getCurrentUrl(router);
		const { locale, redirect } = await routing.client.resolveUrl(
			origin + (url ?? "/"),
		);
		if (url !== getCurrentUrl(router)) continue;

		await i18n.setLocale(locale);
		if (url !== getCurrentUrl(router)) continue;

		refreshLinks(router);
		if (url && redirect) replaceCurrentUrl(router, redirect);
		return;
	}
}

/**
 * Keeps the URL in the current locale, and saves the locale each time `setLocale` changes it. Browser only.
 *
 * **Example** (Current URL is `/about?page=2`)
 *
 * ```ts
 * syncLocale({ router, i18n, routing });
 * await i18n.setLocale("fr"); // the URL is "/fr/about?page=2", and "fr" is saved
 * ```
 *
 * @internal
 * @param options - The router, i18n and routing
 */
export function syncLocale(options: SetupI18nOptions): void {
	const { i18n, router, routing } = options;
	let lastLocale = i18n.locale;
	let latest: Promise<string> | undefined;

	i18n.subscribe(() => {
		const { locale } = i18n;

		// Also called when a download starts. The locale is still the old one then.
		if (locale === lastLocale) return;
		lastLocale = locale;

		// "/about" => "/fr/about"
		refreshLinks(router);

		// "/about?page=2" => "/fr/about?page=2"
		localizeCurrentUrl(options);

		// Saves "fr". Not awaited: a slow account must not delay the URL.
		const save = async () => {
			const url = getCurrentUrl(router);
			const saving = routing.client.changeLocale(url ?? "/", locale);
			latest = saving;
			const target = await saving;
			// A slow save must not take the user back to the page they left.
			if (
				saving === latest &&
				url === getCurrentUrl(router) &&
				!target.startsWith("/")
			)
				window.location.replace(target);
		};

		void save();
	});

	const history: RouterHistory = router.history;
	history.subscribe(({ action }) => {
		// A new page gets its URL from a link, so it is already correct.
		if (action.type === "PUSH" || action.type === "REPLACE") return;

		// The back button can open "/about", from before the locale was "fr". It becomes "/fr/about".
		localizeCurrentUrl(options);
	});
}
