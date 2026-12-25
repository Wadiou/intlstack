import type * as Library from "../../src/index.ts";

/**
 * A small app that uses every part of the library.
 *
 * @returns What the app shows, by name
 */
export function runApp(library: typeof Library): Record<string, unknown> {
	const { createFormatter, createTranslator, defineConfig, textDirection } =
		library;
	const problems: string[] = [];
	const config = defineConfig({
		locales: ["en", "es", "ca"],
		defaultLocale: "en",
		fallback: { ca: ["es"] },
		timeZone: "UTC",
		formats: {
			number: { bytes: (value, { locale }) => `${value} B (${locale})` },
		},
		onError: (error) => problems.push(error.code),
	});
	const messages = {
		en: {
			hello: "Hello {name}",
			quoted: "It''s '{'{name}'}'",
			invited: "{who, select, female {her} male {his} other {their}} party",
			cart: "{n, plural, =0 {Empty} one {One item} other {Many items}}",
			items: "{n, plural, one {# item} other {# items}}",
			size: "{size, number, bytes}",
			terms: "Read <link>the <b>terms</b></link>",
			group: { deep: "Deep" },
		},
		es: { hello: "Hola {name}" },
		ca: {},
	};
	const t = createTranslator({ config, locale: "en", messages });
	const catalan = createTranslator({ config, locale: "ca-ES", messages });
	const format = createFormatter({ config, locale: "en" });
	const quiet = createTranslator({
		config: defineConfig({ locales: ["en"], defaultLocale: "en" }),
		locale: "en",
		messages: { en: { broken: "{" } },
	});

	const shown = {
		hello: t("hello", { name: "Sam" }),
		quoted: t("quoted", { name: "Sam" }),
		invited: t("invited", { who: "male" }),
		cartEmpty: t("cart", { n: 0 }),
		cartMany: t("cart", { n: 5 }),
		appStyle: t("size", { size: 3 }),
		fallback: catalan("hello", { name: "Sam" }),
		rich: t.rich("terms", {
			b: (children: readonly string[]) => `[${children.join("")}]`,
			link: (children: readonly string[]) => `(${children.join("")})`,
		}),
		has: [t.has("group.deep"), t.has("group"), t.has("constructor")],
		directions: ["ar-EG", "en", "pa-Arab"].map((locale) =>
			textDirection(locale),
		),
	};
	const withoutProblems = problems.length === 0;
	const intl = {
		cartOne: t("cart", { n: 1 }),
		items: t("items", { n: 1200 }),
		number: format.number(1234.5),
		date: format.date(0, "long"),
		list: format.list(["a", "b"]),
		relative: format.relativeTime(0, 3 * 24 * 60 * 60 * 1000),
	};

	let configError: unknown;
	try {
		defineConfig({ locales: ["en", "en"], defaultLocale: "en" });
	} catch (error) {
		configError =
			error instanceof library.IntlstackError && error instanceof Error
				? error.message
				: "not our error";
	}
	return {
		shown,
		withoutProblems,
		intl,
		configError,
		brokenMessage: quiet("broken"),
	};
}
