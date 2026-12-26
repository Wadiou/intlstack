/** What `Intl` says about the text of a locale. */
type TextInfo = { readonly direction?: string };

/** Where `Intl` says it: a function in new engines, a property in older ones. */
type LocaleInfo = {
	readonly getTextInfo?: () => TextInfo;
	readonly textInfo?: TextInfo;
};

/** The part of a locale that names its script, such as `Arab` in `pa-Arab`. */
const script = /-(?<name>[a-z]{4})(?:-|$)/iu;
/** Scripts in use today that are written from right to left. */
const rtlScripts = /^(?:adlm|arab|aran|hebr|mand|nkoo|rohg|samr|syrc|thaa)$/iu;
/** Languages usually written in one of them. Only used where `Intl` cannot tell. */
const rtlLanguages =
	/^(?:arz?|ckb|dv|fa|he|iw|ji|ks|lrc|mzn|nqo|pnb|ps|sdh?|syr|ug|ur|yi)(?:-|$)/iu;

/**
 * Asks `Intl` for the direction of a locale.
 *
 * @param locale - The locale
 * @returns The direction, or undefined when `Intl` does not know
 */
function fromIntl(locale: string): string | undefined {
	try {
		const info: Intl.Locale & LocaleInfo = new Intl.Locale(locale);

		// New engines have the function, and older ones the property. Both give { direction: "rtl" }.
		return (info.getTextInfo?.() ?? info.textInfo)?.direction;
	} catch {
		// Not a locale, or a runtime without `Intl.Locale`.
		return undefined;
	}
}

/**
 * Tells in which direction a locale is written.
 *
 * **Details**
 *
 * `Intl` decides where it can. Elsewhere, the script in the locale decides, and then a list of languages.
 *
 * **Example** (The attributes of a page)
 *
 * ```ts
 * textDirection("ar-EG"); // => "rtl"
 * textDirection("en"); // => "ltr"
 * ```
 *
 * @param locale - Any locale
 * @returns The value for the `dir` attribute. It is `ltr` for an unknown locale
 */
export function textDirection(locale: string): "ltr" | "rtl" {
	// "rtl", "ltr", or undefined when `Intl` cannot tell.
	const known = fromIntl(locale);
	if (known === "rtl" || known === "ltr") return known;

	// The script in the locale: "Arab" for "pa-Arab", and undefined for "ar".
	const written = script.exec(locale)?.groups?.name;

	// Without a script, the language decides. "ar" is in the list.
	const isRtl =
		written === undefined
			? rtlLanguages.test(locale)
			: rtlScripts.test(written);

	return isRtl ? "rtl" : "ltr";
}
