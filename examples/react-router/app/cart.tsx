import { useTranslations } from "@intlstack/react-router";
import { useState } from "react";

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
