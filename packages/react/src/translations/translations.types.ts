import type { Translate, Values } from "intlstack";
import type { ReactNode } from "react";

/**
 * The values of a text with tags: ordinary ones, and a function that gives the element of each tag.
 *
 * **Example** (For `Hi {name}, <b>welcome</b>`)
 *
 * ```tsx
 * const values: ReactRichValues = {
 * 	name: "Sam",
 * 	b: (children) => <b>{children}</b>,
 * };
 * ```
 */
export type ReactRichValues = Readonly<
	Record<string, Values[string] | ((children: ReactNode) => ReactNode)>
>;

/**
 * Gives the texts of an app in the current language. `useTranslations` makes it.
 *
 * **Example** (A link inside a text such as `Read <link>the terms</link>.`)
 *
 * ```tsx
 * function Terms({ t }: { t: ReactTranslate<"terms"> }) {
 * 	return (
 * 		<p>
 * 			{t.rich("terms", { link: (text) => <a href="/terms">{text}</a> })}
 * 		</p>
 * 	);
 * }
 * ```
 *
 * @template Key - Keys it can be asked for
 */
export type ReactTranslate<Key extends string = string> = {
	/** The text of a key. `values` fills in the message. */
	(key: Key, values?: Values): string;
	/** Whether a key has a text, in this language or one it falls back to. */
	readonly has: Translate<Key>["has"];
	/** The text of a key with tags, ready to be rendered. `values` has a function for each tag. */
	readonly rich: (key: Key, values?: ReactRichValues) => ReactNode;
};
