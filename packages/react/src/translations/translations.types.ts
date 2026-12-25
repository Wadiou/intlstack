import type { Translate, Values } from "intlstack";
import type { ReactNode } from "react";

/** The values of a text with tags: ordinary ones, and a function that gives the element of each tag. */
export type ReactRichValues = Readonly<
	Record<string, Values[string] | ((children: ReactNode) => ReactNode)>
>;

/**
 * Gives the texts of an app in the current language. `useTranslations` makes it.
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
