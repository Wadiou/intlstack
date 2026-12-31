import {
	createI18n,
	defineConfig,
	I18nProvider,
	useFormatter,
	useLocale,
	useTranslations,
} from "@intlstack/react";
import { getCalendars, getLocales } from "expo-localization";
import { Button, StyleSheet, Text, View } from "react-native";

const config = defineConfig({
	locales: ["en", "fr"],
	defaultLocale: "en",
	formats: { number: { price: { style: "currency", currency: "EUR" } } },
});

const i18n = createI18n({
	config,
	locale: getLocales()[0]?.languageTag,
	timeZone: getCalendars()[0]?.timeZone ?? undefined,
	messages: {
		en: {
			title: "Market basket",
			items: "{count, plural, one {# item} other {# items}}",
			apples: "Apples",
			pears: "pears",
			updated: "Updated {when}",
		},
		fr: {
			title: "Panier du marché",
			items: "{count, plural, one {# article} other {# articles}}",
			apples: "Pommes",
			pears: "poires",
			updated: "Mis à jour {when}",
		},
	},
});

declare module "@intlstack/react" {
	interface Register {
		i18n: typeof i18n;
	}
}

const styles = StyleSheet.create({
	screen: {
		flex: 1,
		justifyContent: "center",
		padding: 28,
		gap: 16,
		backgroundColor: "#f8f6ee",
	},
	title: { fontSize: 30, fontWeight: "700", color: "#15382f" },
	text: { fontSize: 18, color: "#15382f" },
	strong: { fontWeight: "700" },
});

/** The same hooks as on the web, with native text elements. */
function Basket() {
	const { locale, setLocale } = useLocale();
	const t = useTranslations();
	const format = useFormatter();
	const items = [t("apples"), t("pears")];
	const parts = format.listToParts(items);
	const french = locale === "fr";

	return (
		<View style={styles.screen}>
			<Text style={styles.title}>{t("title")}</Text>
			<Text style={styles.text}>{t("items", { count: items.length })}</Text>
			<Text style={styles.text}>
				{parts.map((part) =>
					part.type === "element" ? (
						<Text key={part.value} style={styles.strong}>
							{part.value}
						</Text>
					) : (
						part.value
					),
				)}
			</Text>
			<Text style={styles.text}>{format.numberRange(3, 5, "price")}</Text>
			<Text style={styles.text}>
				{t("updated", { when: format.relativeTime(0, 120_000) })}
			</Text>
			<Button
				title={french ? "English" : "Français"}
				onPress={() => setLocale(french ? "en" : "fr")}
			/>
		</View>
	);
}

/** Provides the app's language and messages to all screens. */
export default function App() {
	return (
		<I18nProvider i18n={i18n}>
			<Basket />
		</I18nProvider>
	);
}
