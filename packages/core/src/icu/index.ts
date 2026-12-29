import koffi from "koffi";

import type { SkeletonFormatter } from "../config/config.types.ts";
import { IntlstackError } from "../core/errors/intlstack-error.ts";

/**
 * ICU reports warnings as negative values and failures as positive ones.
 * @param status - ICU error code after the call
 */
function check(status: Int32Array): void {
	const code = status[0] ?? 0;
	if (code > 0)
		throw new IntlstackError("INVALID_MESSAGE", {
			detail: `ICU error ${code}`,
		});
}

/**
 * ICU strings are UTF-16. Retry with the exact length when the first buffer is too small.
 * @param write - Native call returning the number of UTF-16 code units
 * @returns The exact output without a terminating null
 */
function output(
	write: (buffer: Uint16Array, status: Int32Array) => number,
): string {
	const status = new Int32Array(1);
	let buffer = new Uint16Array(128);
	let length = write(buffer, status);
	if (status[0] === 15) {
		status[0] = 0;
		buffer = new Uint16Array(length + 1);
		length = write(buffer, status);
	}

	check(status);
	return koffi.decode.string16(buffer, length);
}

/**
 * Bind the installed ICU4C library for full number and date skeletons on Node.
 * @param major - Major version of the system ICU library, independent of Node's embedded ICU
 * @param library - Name or absolute path of the ICU internationalization library
 * @returns The skeleton formatter for defineConfig
 */
export function icuSkeletons(
	major: number,
	library = `libicui18n.so.${major}`,
): SkeletonFormatter {
	const icu = koffi.load(library);
	// ICU builds normally suffix their C exports with the major version.
	const openNumber = icu.func(
		`void *unumf_openForSkeletonAndLocale_${major}(str16, int, str, int *)`,
	);
	const closeNumber = icu.func(`void unumf_close_${major}(void *)`);
	const openResult = icu.func(`void *unumf_openResult_${major}(int *)`);
	const closeResult = icu.func(`void unumf_closeResult_${major}(void *)`);
	const decimal = icu.func(
		`void unumf_formatDecimal_${major}(void *, str, int, void *, int *)`,
	);
	const double = icu.func(
		`void unumf_formatDouble_${major}(void *, double, void *, int *)`,
	);
	const text = icu.func(
		`int unumf_resultToString_${major}(void *, void *, int, int *)`,
	);
	const generator = icu.func(`void *udatpg_open_${major}(str, int *)`);
	const best = icu.func(
		`int udatpg_getBestPattern_${major}(void *, str16, int, void *, int, int *)`,
	);
	const closeGenerator = icu.func(`void udatpg_close_${major}(void *)`);
	const openDate = icu.func(
		`void *udat_open_${major}(int, int, str, str16, int, str16, int, int *)`,
	);
	const date = icu.func(
		`int udat_format_${major}(void *, double, void *, int, void *, int *)`,
	);
	const closeDate = icu.func(`void udat_close_${major}(void *)`);

	return (kind, pattern, value, locale, timeZone) => {
		const status = new Int32Array(1);
		if (kind === "number") {
			const formatter = openNumber(pattern, pattern.length, locale, status);
			try {
				check(status);
				const result = openResult(status);
				try {
					check(status);
					// ICU accepts exact decimal strings, including integers larger than int64.
					if (typeof value === "bigint") {
						const digits = String(value);
						decimal(formatter, digits, digits.length, result, status);
					} else double(formatter, value, result, status);
					check(status);
					return output((buf, error) => text(result, buf, buf.length, error));
				} finally {
					if (result) closeResult(result);
				}
			} finally {
				if (formatter) closeNumber(formatter);
			}
		}

		const patterns = generator(locale, status);
		let layout: string;
		try {
			check(status);
			layout = output((buf, error) =>
				best(patterns, pattern, pattern.length, buf, buf.length, error),
			);
		} finally {
			if (patterns) closeGenerator(patterns);
		}

		// UDAT_PATTERN (-2) uses the localized layout produced by the pattern generator.
		const formatter = openDate(
			-2,
			-2,
			locale,
			timeZone ?? null,
			timeZone?.length ?? 0,
			layout,
			layout.length,
			status,
		);
		try {
			check(status);
			return output((buf, error) =>
				date(formatter, value, buf, buf.length, null, error),
			);
		} finally {
			if (formatter) closeDate(formatter);
		}
	};
}
