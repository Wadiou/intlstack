import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Writes the names `Intl` knows as types. Run it with `pnpm names` when a zone or a currency is added to the
 * world, on a recent Node, and look at what changed.
 */

/** The time zone database of the system. It has the new name of a zone that `Intl` lists under the old one. */
const database = "/usr/share/zoneinfo/tzdata.zi";
const target = new URL("../src/core/intl/intl-names.types.ts", import.meta.url);

/** Whether `Intl` can use a time zone. */
function works(timeZone: string): boolean {
	try {
		return Boolean(new Intl.DateTimeFormat("en", { timeZone }));
	} catch {
		return false;
	}
}

/** Every zone name of the database: `Z name …` is a zone, `L other name` a second name for one. */
function databaseZones(): string[] {
	if (!existsSync(database)) {
		throw new Error(`${database} is needed, for the new names of zones`);
	}
	return readFileSync(database, "utf-8")
		.split("\n")
		.flatMap((line) => {
			const [kind, first = "", second = ""] = line.split(" ");
			if (kind === "Z") return [first];
			return kind === "L" ? [second] : [];
		})
		.filter((name) => works(name));
}

/** One type, with a name on each line. */
function typeOf(name: string, about: string, names: readonly string[]): string {
	const sorted = [...new Set(names)].toSorted((a, b) => (a < b ? -1 : 1));
	const lines = sorted.map((value) => `\t| ${JSON.stringify(value)}`);
	return `/** ${about} */\nexport type ${name} =\n${lines.join("\n")};\n`;
}

writeFileSync(
	target,
	[
		"// Made by scripts/update-intl-names.ts. Run `pnpm names` instead of editing it.\n",
		typeOf("TimeZone", "Every time zone, under its old and new names.", [
			...Intl.supportedValuesOf("timeZone"),
			...databaseZones(),
			"UTC",
		]),
		typeOf(
			"Currency",
			"The code of every currency.",
			Intl.supportedValuesOf("currency"),
		),
		typeOf(
			"SimpleUnit",
			"Every unit on its own, such as `kilometer`.",
			Intl.supportedValuesOf("unit"),
		),
		typeOf(
			"NumberingSystem",
			"Every set of digits, such as `latn` for 0 to 9.",
			Intl.supportedValuesOf("numberingSystem"),
		),
		typeOf("Calendar", "Every calendar.", Intl.supportedValuesOf("calendar")),
	].join("\n"),
);
