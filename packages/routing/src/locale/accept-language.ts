import type { RoutingRequest } from "./locale.types.ts";

/** Browsers send fewer. More than this is not a reader. */
const most = 30;

/** How much a language is wanted: from 0, which refuses it, to 1. */
const weight = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/u;

/**
 * Guesses the language from the settings of the browser, which it sends as `Accept-Language`.
 *
 * **Example** (What a browser in Taiwan sends)
 *
 * ```ts
 * const headers = new Headers({ "accept-language": "zh-TW,zh;q=0.9,en;q=0.8" });
 *
 * acceptLanguage().read({ request: { url: "/", headers } }); // => ["zh-TW", "zh", "en"]
 * ```
 *
 * @returns The guess, for `infer`
 */
export function acceptLanguage(): {
	readonly read: (context: {
		readonly request: RoutingRequest;
	}) => readonly string[];
} {
	return {
		read: ({ request }) =>
			(request.headers.get("accept-language") ?? "")
				// "fr;q=0.8,en" becomes "fr;q=0.8" and "en".
				.split(",", most)
				.map((part) => {
					// "fr;q=0.8" becomes the language "fr" and the setting "q=0.8".
					const [language = "", ...settings] = part
						.split(";")
						.map((text) => text.trim());
					// The number after "q=". Without one, the language is fully wanted.
					const [, wanted = "1"] =
						settings
							.map((text) => /^q\s*=\s*(?<weight>.*)$/iu.exec(text))
							.find((found) => found !== null) ?? [];
					return { language, wanted: weight.test(wanted) ? Number(wanted) : 0 };
				})
				// "q=0" means "not this one".
				.filter(({ language, wanted }) => language !== "" && wanted > 0)
				// The most wanted first. Equal ones keep their order.
				.sort((a, b) => b.wanted - a.wanted)
				.map(({ language }) => language),
	};
}
