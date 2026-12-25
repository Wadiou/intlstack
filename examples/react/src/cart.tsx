import { useFormatter, useTranslations } from "@intlstack/react";
import { useState } from "react";

const price = 4.5;
const delivery = [
	new Date("2027-01-05T10:00:00Z"),
	new Date("2027-01-08T10:00:00Z"),
] as const;

export function Cart() {
	const t = useTranslations("cart");
	const format = useFormatter();
	const [count, setCount] = useState(1);

	return (
		<section>
			<h2>{t("heading")}</h2>
			<p className="count">{t("count", { count })}</p>
			<p>{t("total", { total: count * price })}</p>
			<p>{t("delivery", { dates: format.dateRange(...delivery) })}</p>
			<div className="row">
				<button
					disabled={count === 0}
					onClick={() => setCount(count - 1)}
					type="button"
				>
					{t("remove")}
				</button>
				<button onClick={() => setCount(count + 1)} type="button">
					{t("add")}
				</button>
			</div>
		</section>
	);
}
