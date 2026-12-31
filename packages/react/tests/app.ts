import {
	createI18n,
	createCatalog,
	defineConfig,
	type IntlstackError,
	type Messages,
} from "../src/index.ts";

export const en = {
	title: "Shop",
	cart: {
		items: "{count, plural, one {# item} other {# items}}",
		total: { label: "Total" },
	},
	terms: "Read <link>the <b>terms</b></link>, {name}",
} as const;
export const fr = {
	title: "Boutique",
	cart: {
		items: "{count, plural, one {# article} other {# articles}}",
		total: { label: "Total" },
	},
	terms: "Lisez <link>les <b>conditions</b></link>, {name}",
};

/** The app of the specs. French can be a download. */
export function createApp({
	french = fr,
	locale,
	onError,
}: {
	french?: Messages | (() => Promise<Messages>);
	locale?: string;
	onError?: (error: IntlstackError) => void;
} = {}) {
	const config = defineConfig({
		locales: ["en", "fr"],
		defaultLocale: "en",
		formats: { number: { money: { style: "currency", currency: "EUR" } } },
		onError,
	});
	return createI18n({ config, locale, messages: { en, fr: french } });
}

export const checkout = createCatalog({
	config: defineConfig({ locales: ["en", "fr"], defaultLocale: "en" }),
	messages: {
		en: { pay: "Pay {price, number}", terms: "Read <link>terms</link>" },
		fr: async () => ({
			pay: "Payer {price, number}",
			terms: "Lire <link>conditions</link>",
		}),
	},
});

/** Registered as an app does it, so the specs are typed like one. */
declare module "../src/index.ts" {
	interface Register {
		i18n: ReturnType<typeof createApp>;
		bundles: { checkout: typeof checkout };
	}
}
