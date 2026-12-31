import type { RenderTag, RichValues, Translate } from "intlstack";
import { createElement, Fragment, type ReactNode } from "react";

import type { ReactRichValues, ReactTranslate } from "./translations.types.ts";

/**
 * Makes one node of texts and elements. As the children of a fragment, they need no `key`.
 *
 * @param parts - Texts and elements, in order
 * @returns The node
 */
function join(parts: readonly ReactNode[]): ReactNode {
	return createElement(Fragment, null, ...parts);
}

/**
 * Lets the function of a tag take a node, in place of a list of texts and elements.
 *
 * @param values - Values from the app
 * @returns The values for the core
 */
function toRichValues(values: ReactRichValues): RichValues<ReactNode> {
	return Object.fromEntries(
		Object.entries(values).map(([name, value]) => {
			if (typeof value !== "function") return [name, value];
			const render: RenderTag<ReactNode> = (children) => value(join(children));
			return [name, render];
		}),
	);
}

/**
 * Makes a translate function whose rich texts are React nodes.
 *
 * **Example** (A tag that becomes an element)
 *
 * ```tsx
 * const config = defineConfig({ locales: ["en"], defaultLocale: "en" });
 * const messages = { en: { terms: "Read <b>this</b>." } };
 * const t = reactTranslate(createTranslator({ config, locale: "en", messages }));
 *
 * const terms = <p>{t.rich("terms", { b: (text) => <b>{text}</b> })}</p>;
 * ```
 *
 * @internal
 * @param translate - The function of the core
 * @returns The function for React
 */
export function reactTranslate<Key extends string>(
	translate: Translate<Key>,
): ReactTranslate<Key> {
	const rich: ReactTranslate<Key>["rich"] = (key, values = {}) =>
		join(translate.rich<ReactNode>(key, toRichValues(values)));
	return Object.assign(
		(...[key, values]: Parameters<ReactTranslate<Key>>) =>
			translate(key, values),
		{ has: translate.has, raw: translate.raw, rich },
	);
}
