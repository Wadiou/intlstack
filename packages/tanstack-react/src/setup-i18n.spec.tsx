import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	type LocationRewrite,
	Link,
	Outlet,
	redirect,
	RouterProvider,
	useNavigate,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { checkout, config, createAppI18n, fr } from "../tests/app.ts";
import { initializeClient, syncLocaleWithHistory } from "./client-locale.ts";
import {
	custom,
	defineRouting,
	type MessageSource,
	type PrefixMode,
	type RoutingSettings,
	useLocale,
	useTranslations,
} from "./index.ts";
import { setupI18n } from "./setup-i18n.ts";

type Visit = {
	readonly url: string;
	readonly french?: MessageSource;
	readonly persist?: RoutingSettings<"en" | "fr">["persist"];
	readonly prefix?: PrefixMode;
	readonly basepath?: string;
	readonly rewrite?: LocationRewrite;
	readonly Wrap?: (props: { children: ReactNode }) => ReactElement;
};

function Layout() {
	const navigate = useNavigate();
	const t = useTranslations();
	const { setLocale } = useLocale();
	return (
		<>
			<Link hash="team" search={{ page: 2 }} to="/about">
				About
			</Link>
			<Link to="/api/docs">API</Link>
			<button onClick={() => navigate({ to: "/about" })} type="button">
				Go
			</button>
			<button onClick={() => setLocale("fr")} type="button">
				Français
			</button>
			<button onClick={() => setLocale("en")} type="button">
				English
			</button>
			<h1>{t("title")}</h1>
			<Outlet />
		</>
	);
}

/** A small app with real routes, opened at a URL. */
function renderApp(visit: Visit) {
	const { url, french, persist, prefix, basepath, rewrite, Wrap } = visit;
	const root = createRootRoute({ component: Layout });
	const page = (path: string, text: string) =>
		createRoute({ component: () => text, getParentRoute: () => root, path });
	const old = createRoute({
		beforeLoad: () => {
			throw redirect({ to: "/about" });
		},
		getParentRoute: () => root,
		path: "/old",
	});
	const history = createMemoryHistory({ initialEntries: [url] });
	const router = createRouter({
		basepath,
		history,
		Wrap,
		rewrite,
		routeTree: root.addChildren([
			page("/", "Home page"),
			page("/about", "About page"),
			old,
		]),
	});

	const routing = defineRouting({ config, ignore: ["/api"], persist, prefix });
	setupI18n({ i18n: createAppI18n(french), router, routing });

	render(<RouterProvider router={router} />);
	return history;
}

async function openApp(visit: Visit) {
	const history = renderApp(visit);
	await screen.findByText("About");
	return history;
}

const getHref = (name: string) =>
	screen.getByRole("link", { name }).getAttribute("href");

function Checkout() {
	const t = useTranslations("checkout");
	return <p>{t("pay")}</p>;
}

describe("route messages", () => {
	it("loads a feature on entry and changes its language with the layout", async () => {
		const i18n = createAppI18n();
		const root = createRootRoute({ component: Layout });

		const route = createRoute({
			path: "/checkout",
			getParentRoute: () => root,
			component: Checkout,
			loader: async () => {
				await i18n.addBundles({ checkout });
			},
		});
		const history = createMemoryHistory({ initialEntries: ["/fr/checkout"] });
		const router = createRouter({
			history,
			routeTree: root.addChildren([route]),
		});
		setupI18n({ i18n, router, routing: defineRouting({ config }) });
		render(<RouterProvider router={router} />);
		await screen.findByText("Payer");
		expect(screen.getByRole("heading").textContent).toBe("Boutique");
		expect(history.location.href).toBe("/fr/checkout");
		fireEvent.click(screen.getByText("English"));
		await screen.findByText("Pay");
		expect(history.location.href).toBe("/checkout");
	});
});

describe("the links of TanStack", () => {
	it("go to the URL of the locale", async () => {
		await openApp({ url: "/fr" });
		expect(getHref("About")).toBe("/fr/about?page=2#team");
	});

	it("have no prefix in the default locale", async () => {
		await openApp({ url: "/" });
		expect(getHref("About")).toBe("/about?page=2#team");
	});

	it("follow the prefix setting", async () => {
		await openApp({ prefix: "always", url: "/en" });
		expect(getHref("About")).toBe("/en/about?page=2#team");
	});

	it("leave ignored paths alone", async () => {
		await openApp({ url: "/fr" });
		expect(getHref("API")).toBe("/api/docs");
	});
});

describe("the pages of TanStack", () => {
	it("open from a URL with a locale", async () => {
		const history = await openApp({ url: "/fr/about" });
		await expect(screen.findByText("About page")).resolves.toBeDefined();
		expect(history.location.href).toBe("/fr/about");
	});

	it("open with useNavigate, and the back button returns", async () => {
		const history = await openApp({ url: "/fr" });
		fireEvent.click(screen.getByRole("button", { name: "Go" }));
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");

		history.back();
		await screen.findByText("Home page");
		expect(history.location.href).toBe("/fr");
	});

	it("open after a redirect", async () => {
		const history = await openApp({ url: "/fr/old" });
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");
	});
});

describe("an app with its own URL settings", () => {
	it("keeps its basepath", async () => {
		await openApp({ basepath: "/shop", url: "/shop/fr/about" });
		await screen.findByText("About page");
		expect(getHref("About")).toBe("/shop/fr/about?page=2#team");
	});

	it.each([
		["/shop/about?page=2", "/shop/fr/about?page=2"],
		["/shop", "/shop/fr"],
	])("opens %s in French as %s", async (url, expected) => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await openApp({ basepath: "/shop", url });
		await vi.waitFor(() => expect(history.location.href).toBe(expected));
	});

	it("leaves a URL outside its basepath alone", async () => {
		// "/shopping" starts with "/shop", but it is another app.
		document.cookie = "LOCALE=fr; Path=/";
		const history = await openApp({ basepath: "/shop", url: "/shopping" });
		await vi.waitFor(() => expect(getTitle()).toBe("Boutique"));
		await act(async () => {});
		expect(history.location.href).toBe("/shopping");
	});

	it("keeps its own rewrite", async () => {
		// The app shows "/about" as "/about-us".
		const rewrite: LocationRewrite = {
			input: ({ url }) => {
				url.pathname = url.pathname.replace("/about-us", "/about");
				return url;
			},
			output: ({ url }) => {
				url.pathname = url.pathname.replace("/about", "/about-us");
				return url;
			},
		};
		await openApp({ rewrite, url: "/fr/about-us" });
		await screen.findByText("About page");
		expect(getHref("About")).toBe("/fr/about-us?page=2#team");
	});
});

function AppWrap({ children }: { readonly children: ReactNode }) {
	const t = useTranslations();
	return <main aria-label={t("title")}>{children}</main>;
}

describe("the provider", () => {
	it("is added, so the pages have their translations", async () => {
		await openApp({ url: "/fr" });
		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("is around the Wrap of the app, which can translate too", async () => {
		await openApp({ url: "/fr", Wrap: AppWrap });
		const main = screen.getByRole("main", { name: "Boutique" });
		expect(main.contains(screen.getByRole("heading"))).toBeTruthy();
	});
});

const getTitle = () => screen.getByRole("heading").textContent;

describe("the first locale", () => {
	it("is the one of the URL, before the saved one", async () => {
		document.cookie = "LOCALE=en; Path=/";
		const history = await openApp({ url: "/fr/about" });
		expect(getTitle()).toBe("Boutique");
		expect(history.location.href).toBe("/fr/about");
	});

	it("is the saved one, and the URL gets it", async () => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await openApp({ url: "/about?page=2" });
		expect(getTitle()).toBe("Boutique");
		await vi.waitFor(() =>
			expect(history.location.href).toBe("/fr/about?page=2"),
		);
	});

	it("is the one of the browser when none is saved", async () => {
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA", "en"]);
		const history = await openApp({ url: "/about" });
		expect(getTitle()).toBe("Boutique");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
	});

	it("is kept when the URL gets its right form", async () => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await openApp({ url: "/en/about?page=2" });
		await vi.waitFor(() => expect(history.location.href).toBe("/about?page=2"));
		expect(getTitle()).toBe("Shop");
	});

	it("stays in the URL when it could be lost without it", async () => {
		// Nothing was saved before, so this browser may refuse cookies. "/about" would be in French again.
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr"]);
		const history = await openApp({ url: "/en/about" });
		await vi.waitFor(() => expect(document.cookie).toBe("LOCALE=en"));
		expect(getTitle()).toBe("Shop");
		expect(history.location.href).toBe("/en/about");
	});

	it("is the default one when the app has none of the others", async () => {
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["de"]);
		const history = await openApp({ url: "/about" });
		expect(getTitle()).toBe("Shop");
		expect(history.location.href).toBe("/about");
	});

	it("is waited for, so no other locale is shown before it", async () => {
		const account = Promise.withResolvers<string>();
		const messages = Promise.withResolvers<typeof fr>();
		const read = vi.fn<() => Promise<string>>(() => account.promise);
		const french = vi.fn<() => Promise<typeof fr>>(() => messages.promise);
		const persist = [
			custom({ client: { read, write: () => {} }, server: false }),
		];
		renderApp({ french, persist, url: "/about" });

		// The account has not answered yet.
		await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
		expect(document.body.textContent).toBe("");

		// It is French, and its messages are still on their way.
		await act(async () => account.resolve("fr"));
		await vi.waitFor(() => expect(french).toHaveBeenCalledOnce());
		expect(document.body.textContent).toBe("");

		messages.resolve(fr);
		await expect(screen.findByText("Boutique")).resolves.toBeDefined();
	});
});

/** A place that already has a language, such as an account. */
const createAccount = (saved: Promise<string> | string) => {
	const write = vi.fn<(locale: string) => void>();
	const place = custom({
		client: { read: () => saved, write },
		server: false,
	});
	return { persist: [place], write };
};

describe("the locale of the first URL", () => {
	it("keeps the current URL when the preferred language fails to load", async () => {
		const history = createMemoryHistory({ initialEntries: ["/about"] });
		const router = createRouter({ history, routeTree: createRootRoute() });
		const report = vi.spyOn(console, "error").mockImplementation(() => {});
		const i18n = createAppI18n(async () => {
			throw new Error("offline");
		});
		const { persist } = createAccount("fr");
		const routing = defineRouting({ config, persist });
		await initializeClient({ router, routing, i18n });
		expect(i18n.locale).toBe("en");
		expect(history.location.href).toBe("/about");
		expect(report).toHaveBeenCalledOnce();
		report.mockRestore();
	});

	it.each(["preferences", "messages"])(
		"uses the latest page when navigation interrupts loading %s",
		async (pending) => {
			const history = createMemoryHistory({ initialEntries: ["/about"] });
			const router = createRouter({ history, routeTree: createRootRoute() });
			const account = Promise.withResolvers<string>();
			const messages = Promise.withResolvers<typeof fr>();
			const started = Promise.withResolvers<undefined>();
			const french = vi.fn<() => Promise<typeof fr>>(() => {
				started.resolve(undefined);
				return messages.promise;
			});
			const i18n = createAppI18n(french);
			const { persist } = createAccount(account.promise);
			const routing = defineRouting({ config, persist, prefix: "always" });
			const ready = initializeClient({ router, routing, i18n });

			if (pending === "messages") {
				account.resolve("fr");
				await started.promise;
			}

			history.push("/en/cart?q=1#items");
			account.resolve("fr");
			messages.resolve(fr);
			await ready;

			expect(history.location.href).toBe("/en/cart?q=1#items");
			expect(i18n.locale).toBe("en");
			expect(french).toHaveBeenCalledTimes(pending === "preferences" ? 0 : 1);
		},
	);

	it("is saved when the reader had another one", async () => {
		const { persist, write } = createAccount("fr");
		await openApp({ persist, url: "/en/about" });
		await vi.waitFor(() => expect(write).toHaveBeenCalledWith("en"));
	});

	it("is not saved again when the reader already has it", async () => {
		const { persist, write } = createAccount("fr");
		await openApp({ persist, url: "/fr/about" });
		await act(async () => screen.findByText("About page"));
		expect(write).not.toHaveBeenCalled();
	});
});

const click = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));

describe("changing the locale with a button", () => {
	it("changes the texts, the URL and the links", async () => {
		const history = await openApp({ url: "/about?page=2" });
		click("Français");
		await vi.waitFor(() => expect(getTitle()).toBe("Boutique"));
		await vi.waitFor(() => {
			expect(history.location.href).toBe("/fr/about?page=2");
			expect(getHref("About")).toBe("/fr/about?page=2#team");
		});
	});

	it("removes the locale from the URL for the default one", async () => {
		const history = await openApp({ url: "/fr/about" });
		click("English");
		await vi.waitFor(() => {
			expect(history.location.href).toBe("/about");
			expect(getHref("About")).toBe("/about?page=2#team");
		});
	});

	it("keeps the basepath", async () => {
		const history = await openApp({ basepath: "/shop", url: "/shop/about" });
		click("Français");
		await vi.waitFor(() =>
			expect(history.location.href).toBe("/shop/fr/about"),
		);
	});

	it("changes the links of a page whose URL has no locale", async () => {
		const history = await openApp({ url: "/api/docs" });
		click("Français");
		await vi.waitFor(() =>
			expect(getHref("About")).toBe("/fr/about?page=2#team"),
		);
		expect(history.location.href).toBe("/api/docs");
	});

	it.each([
		{ pages: [], calls: [["https://example.fr/about"]] },
		{ pages: ["/cart"], calls: [] },
		{ pages: ["/cart", "/about"], calls: [] },
	])(
		"only completes a domain switch on its starting entry after visiting $pages",
		async ({ pages, calls }) => {
			const history = createMemoryHistory({ initialEntries: ["/about"] });
			const router = createRouter({ history, routeTree: createRootRoute() });
			const i18n = createAppI18n();
			const saving = Promise.withResolvers<undefined>();
			const replace = vi
				.spyOn(window.location, "replace")
				.mockImplementation(() => {});
			const routing = defineRouting({
				config,
				domains: { en: "example.org", fr: "example.fr" },
				persist: [
					{
						server: false,
						client: { read: () => {}, write: () => saving.promise },
					},
				],
			});
			syncLocaleWithHistory({ router, i18n, routing });
			await i18n.setLocale("fr");
			for (const page of pages) history.push(page);
			await act(async () => saving.resolve(undefined));
			expect(replace.mock.calls).toStrictEqual(calls);
		},
	);

	it("adds no history entry", async () => {
		const history = await openApp({ url: "/about" });
		const { length } = history;
		click("Français");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
		expect(history).toHaveLength(length);
	});

	it("saves the locale, and does not wait for it to change the URL", async () => {
		// This account never answers when it saves.
		const saving = Promise.withResolvers<undefined>();
		const write = vi.fn<() => Promise<undefined>>(() => saving.promise);
		const persist = [
			custom({ client: { read: () => "en", write }, server: false }),
		];
		const history = await openApp({ persist, url: "/about" });
		click("Français");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
		expect(write).toHaveBeenCalledExactlyOnceWith("fr");
	});

	it("keeps the URL until the messages are loaded", async () => {
		const messages = Promise.withResolvers<typeof fr>();
		const history = await openApp({
			french: () => messages.promise,
			url: "/about",
		});
		click("Français");
		await act(async () => {});
		expect([getTitle(), history.location.href]).toStrictEqual([
			"Shop",
			"/about",
		]);

		await act(async () => messages.resolve(fr));
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
		expect(getTitle()).toBe("Boutique");
	});
});

describe("the back button, after the locale changed", () => {
	it("goes to the previous page, in the current locale", async () => {
		const history = await openApp({ url: "/" });
		click("Go");
		await screen.findByText("About page");
		click("Français");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));

		history.back();
		await screen.findByText("Home page");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr"));
		expect(getTitle()).toBe("Boutique");

		// The next page is still there.
		history.forward();
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");
	});

	it("leaves a URL that is already in the current locale", async () => {
		// Nothing was saved before, so "/en" stays: this browser may refuse cookies.
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr"]);
		const history = await openApp({ url: "/en" });
		click("Go");
		await screen.findByText("About page");

		history.back();
		await screen.findByText("Home page");
		await act(async () => {});
		expect(history.location.href).toBe("/en");
	});
});
