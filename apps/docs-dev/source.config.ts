import { remarkMdxMermaid } from "fumadocs-core/mdx-plugins";
import {
	rehypeCode,
	rehypeCodeDefaultOptions,
} from "fumadocs-core/mdx-plugins/rehype-code";
import { remarkCodeTab } from "fumadocs-core/mdx-plugins/remark-code-tab";
import { defineConfig, defineDocs } from "fumadocs-mdx/config";

export const docs = defineDocs({
	dir: "content/tmp",
	docs: {
		postprocess: {
			includeProcessedMarkdown: true,
		},
	},
});

export default defineConfig({
	mdxOptions: {
		remarkPlugins: [remarkMdxMermaid, remarkCodeTab],
		rehypePlugins: [
			[
				rehypeCode,
				{
					...rehypeCodeDefaultOptions,
					langAlias: {
						env: "dotenv",
						caddy: "nginx",
					},
					fallbackLanguage: "text",
				},
			],
		],
	},
});
