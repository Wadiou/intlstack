"use client";

import { useTranslations } from "@intlstack/next";
import { useState } from "react";

/** Its count starts again when the locale changes, because Next creates everything in `[locale]` again. */
export function Cart() {
	const t = useTranslations("cart");
	const [count, setCount] = useState(0);

	return (
		<section>
			<p className="count">{t("count", { count })}</p>
			<button onClick={() => setCount(count + 1)} type="button">
				{t("add")}
			</button>
		</section>
	);
}
