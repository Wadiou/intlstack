import { createFileRoute, notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { Suspense } from "react";

import {
	baseOptions,
	docsLayoutOptions,
} from "@/components/docs-layout-options";
import { docsClientLoader } from "@/components/docs-page-content";
import { source } from "@/lib/source";

export const Route = createFileRoute("/$")({
	component: Page,
	loader: async ({ params }) => {
		const slugs = params._splat?.split("/").filter(Boolean) ?? [];
		const data = await serverLoader({ data: slugs });
		await docsClientLoader.preload(data.path);
		return data;
	},
});

const serverLoader = createServerFn({ method: "GET" })
	.validator((slugs: string[]) => slugs)
	.handler(async ({ data: slugs }) => {
		const page = source.getPage(slugs);
		if (!page) throw notFound();

		return {
			path: page.path,
			pageTree: await source.serializePageTree(source.getPageTree()),
			frontmatter: {
				title: page.data.title,
				description: page.data.description,
			},
			slugs,
		};
	});

function Page() {
	const data = useFumadocsLoader(Route.useLoaderData());

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<DocsLayout
				{...baseOptions()}
				{...docsLayoutOptions}
				tree={data.pageTree}
			>
				<Suspense>{docsClientLoader.useContent(data.path)}</Suspense>
			</DocsLayout>
		</div>
	);
}
