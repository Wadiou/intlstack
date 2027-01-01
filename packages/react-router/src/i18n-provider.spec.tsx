// @vitest-environment happy-dom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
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

import { catalog, config, createPage } from "../tests/app.ts";
import {
	createI18nMiddleware,
	defineRouting,
	I18nProvider,
	useLocale,
	useTranslations,
} from "./index.ts";

const routing = defineRouting({ config });
const { i18n, middleware } = createI18nMiddleware({ routing, catalog });

function loader({ context }: LoaderFunctionArgs<RouterContextProvider>) {
	const { locale, messages } = context.get(i18n);
	return { locale, messages };
}

function Title() {
	const { locale, pending, setLocale } = useLocale();
	const t = useTranslations("common");
	const page = useTranslations("about");
	return (
		<button
			type="button"
			title={page("name")}
			lang={locale}
			data-pending={pending}
			onClick={() => setLocale("en")}
		>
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

	it.each(["/fr/cart", "/fr/about"])(
		"discards the pending switch after navigating away and ending at %s",
		async (destination) => {
			const slow = Promise.withResolvers<undefined>();
			const rules = defineRouting({
				config,
				persist: [
					{
						server: false,
						client: { read: () => {}, write: () => slow.promise },
					},
				],
			});
			const { locale, messages } = await catalog.forLocale("fr");
			const router = createMemoryRouter(
				[
					{
						id: "root",
						path: "*",
						element: <Root rules={rules} />,
						loader: () => ({ locale, messages }),
					},
				],
				{
					initialEntries: ["/fr/about"],
					hydrationData: { loaderData: { root: { locale, messages } } },
				},
			);
			render(<RouterProvider router={router} />);
			fireEvent.click(screen.getByRole("button"));
			expect(screen.getByRole("button").dataset.pending).toBe("en");
			await act(async () => router.navigate("/fr/cart"));
			expect(screen.getByRole("button").dataset.pending).toBeUndefined();
			if (destination === "/fr/about")
				await act(async () => router.navigate(-1));
			await act(async () => slow.resolve(undefined));
			expect(router.state.location.pathname).toBe(destination);
			router.dispose();
		},
	);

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
		expect(original.title).toBe("À propos");
		expect(clientLoader).not.toHaveBeenCalled();
		expect(onRecoverableError).not.toHaveBeenCalled();
		router.dispose();
	});

	it.each(["never", "as-needed"] as const)(
		"waits for the data router with prefix %s",
		async (prefix) => {
			const rules = defineRouting({ config, prefix });
			const { locale, messages } = await catalog.forLocale("fr");
			const page = createPage({ locale, messages });
			const loading = Promise.withResolvers<undefined>();
			const completed = vi.fn<() => void>();

			function Switch() {
				const { setLocale, pending } = useLocale();
				const change = async () => {
					await setLocale("en");
					completed();
				};

				return (
					<button type="button" onClick={change}>
						{pending ?? "idle"}
					</button>
				);
			}

			const router = createMemoryRouter(
				[
					{
						id: "root",
						path: "*",
						loader: async () => {
							await loading.promise;
							return null;
						},
						element: (
							<I18nProvider i18n={page} routing={rules}>
								<Switch />
							</I18nProvider>
						),
					},
				],
				{
					initialEntries: [prefix === "never" ? "/about" : "/fr/about"],
					hydrationData: { loaderData: { root: null } },
				},
			);
			render(<RouterProvider router={router} />);
			await act(async () => {
				fireEvent.click(screen.getByRole("button"));
			});
			expect(screen.getByRole("button").textContent).toBe("en");
			expect(completed).not.toHaveBeenCalled();
			await act(async () => loading.resolve(undefined));
			expect(completed).toHaveBeenCalledOnce();
			expect(screen.getByRole("button").textContent).toBe("idle");
			router.dispose();
		},
	);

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
					initialEntries: [
						{
							pathname: start,
							search: "?q=1",
							hash: "#top",
							state: { from: "cart" },
						},
					],
					basename: "/shop",
					hydrationData: { loaderData: { root: { locale, messages } } },
				},
			);
			render(<RouterProvider router={router} />);
			fireEvent.click(screen.getByRole("button", { name: "Boutique" }));
			const button = await screen.findByRole("button", { name: "Shop" });
			expect(button.title).toBe("About");
			expect(router.state.location).toMatchObject({
				pathname: end,
				state: { from: "cart" },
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
