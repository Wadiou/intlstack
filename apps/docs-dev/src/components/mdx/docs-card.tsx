import { Card, type CardProps } from "fumadocs-ui/components/card";
import { icons } from "lucide-react";
import { createElement, type ReactNode } from "react";

export { Cards } from "fumadocs-ui/components/card";

function resolveLucideIcon(icon: ReactNode): ReactNode {
	if (typeof icon !== "string") return icon;
	// oxlint-disable-next-line import/namespace, typescript/no-unsafe-type-assertion -- the icon name comes from the page, so it is looked up by key; the narrower type is known from the surrounding code
	const Icon = icons[icon as keyof typeof icons];
	if (!Icon) {
		console.warn(`[docs-card] Unknown icon: ${icon}`);
		return icon;
	}
	return createElement(Icon);
}

export function DocsCard({ icon, ...props }: CardProps) {
	return <Card icon={resolveLucideIcon(icon)} {...props} />;
}
