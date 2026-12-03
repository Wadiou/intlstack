const leadingSlash = /^\//u;
const markdownSuffix = /\.mdx?$/u;
const indexPageSlug = "index";

export function buildMarkdownUrl(pagePath: string): string {
	const relative = pagePath
		.replace(leadingSlash, "")
		.replace(markdownSuffix, "");
	const segments =
		relative && relative !== indexPageSlug ? relative.split("/") : [];

	if (segments.length === 0) {
		segments.push(`${indexPageSlug}.md`);
	} else {
		segments[segments.length - 1] += ".md";
	}

	return `/${segments.join("/")}`;
}
