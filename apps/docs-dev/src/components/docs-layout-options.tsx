import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

import { DocsLogo } from "@/components/docs-logo";
import { productName } from "@/lib/shared";

export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: (
				<>
					<DocsLogo className="size-8" />
					<span className="font-semibold">{productName}</span>
				</>
			),
		},
	};
}

export const docsLayoutOptions = {
	sidebar: {
		defaultOpenLevel: 0,
	},
};
