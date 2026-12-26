import { useTranslations } from "@intlstack/tanstack-react";
import { useState } from "react";

/** Its count stays when the locale changes, because the page is not reloaded. */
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
