// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useMemo } from "react";
import { renderToString } from "react-dom/server";
import {
	createMemoryRouter,
	createStaticHandler,
	createStaticRouter,
	type LoaderFunctionArgs,
	RouterContextProvider,
	RouterProvider,
	StaticRouterProvider,
	useLoaderData,
} from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
	createCatalog,
	createI18n,
	createI18nMiddleware,
	defineConfig,
	defineRouting,
	I18nProvider,
	useLocale,
	useTranslations,
} from "./index.ts";

const config = defineConfig({ locales: ["en", "fr"], defaultLocale: "en" });
const routing = defineRouting({ config });
const catalog = createCatalog({
	config,
	messages: {
		en: { title: "Shop" },
		fr: async () => ({ title: "Boutique" }),
	},
});
const { i18n, middleware } = createI18nMiddleware({ routing, catalog });

function loader({ context }: LoaderFunctionArgs<RouterContextProvider>) {
	const { locale, messages } = context.get(i18n);
	return { locale, messages };
}

function createPage(data: ReturnType<typeof loader>) {
	return createI18n({ config, ...data });
}

declare module "./index.ts" {
	interface Register {
		i18n: ReturnType<typeof createPage>;
	}
}

function Title() {
	const { locale, setLocale } = useLocale();
	const t = useTranslations();
	return (
		<button type="button" lang={locale} onClick={() => setLocale("en")}>
			{t("title")}
		</button>
	);
}

function Root({ rules = routing }: { readonly rules?: typeof routing } = {}) {
	const data = useLoaderData<typeof loader>();
	const page = useMemo(() => createPage(data), [data]);
	return (
		<I18nProvider routing={rules} i18n={page}>
			<Title />
		</I18nProvider>
	);
}

describe(I18nProvider, () => {
	afterEach(() => {
		cleanup();
		document.cookie = "LOCALE=; Path=/; Max-Age=0";
	});

	it("hydrates a lazy French page from the server loader without running a client loader", async () => {
		const route = { id: "root", path: "*", Component: Root };
		const handler = createStaticHandler([
			{ ...route, middleware: [middleware], loader },
		]);
		const request = new Request("https://shop.test/fr/about");
		const result = await handler.query(request, {
			requestContext: new RouterContextProvider(),
			generateMiddlewareResponse: async (query) => {
				const context = await query(request);
				if (context instanceof Response) return context;

				const router = createStaticRouter(handler.dataRoutes, context);
				const html = renderToString(
					<StaticRouterProvider
						router={router}
						context={context}
						hydrate={false}
					/>,
				);
				return Response.json({ html, loaderData: context.loaderData });
			},
		});
		if (!(result instanceof Response))
			throw new TypeError("Missing server response");
		const { html, loaderData } = await result.json();
		const container = document.createElement("div");
		document.body.append(container);
		container.innerHTML = html;
		const original = screen.getByRole("button", { name: "Boutique" });
		const clientLoader = vi.fn<() => void>();
		const router = createMemoryRouter([{ ...route, loader: clientLoader }], {
			initialEntries: ["/fr/about"],
			hydrationData: { loaderData },
		});
		const onRecoverableError = vi.fn<() => void>();
		render(<RouterProvider router={router} />, {
			container,
			hydrate: true,
			onRecoverableError,
		});
		expect(screen.getByRole("button")).toBe(original);
		expect(original.lang).toBe("fr");
		expect(clientLoader).not.toHaveBeenCalled();
		expect(onRecoverableError).not.toHaveBeenCalled();
		router.dispose();
	});

	it.each([
		{ prefix: "as-needed", start: "/shop/fr/about", end: "/shop/about" },
		{ prefix: "never", start: "/shop/about", end: "/shop/about" },
	] as const)(
		"renders new loader data with prefix $prefix",
		async ({ prefix, start, end }) => {
			const rules = defineRouting({ config, prefix });
			const { locale, messages } = await catalog.forLocale("fr");
			const router = createMemoryRouter(
				[
					{
						id: "root",
						path: "*",
						element: <Root rules={rules} />,
						loader: async () => {
							const english = await catalog.forLocale("en");
							return { locale: english.locale, messages: english.messages };
						},
					},
				],
				{
					initialEntries: [`${start}?q=1#top`],
					basename: "/shop",
					hydrationData: { loaderData: { root: { locale, messages } } },
				},
			);
			render(<RouterProvider router={router} />);
			fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
			await screen.findByRole("button", { name: "Shop" });
			expect(router.state.location).toMatchObject({
				pathname: end,
				search: "?q=1",
				hash: "#top",
			});
			expect(router.state.historyAction).toBe(
				prefix === "never" ? "POP" : "REPLACE",
			);
			expect(document.cookie).toContain("LOCALE=en");
			router.dispose();
		},
	);
});
