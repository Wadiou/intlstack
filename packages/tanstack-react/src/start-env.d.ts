/** What Start writes in the code when it builds the app. Only for this package: a `.d.ts` file is not published. */
interface ImportMeta {
	readonly env: { readonly TSS_ROUTER_BASEPATH?: string };
}
