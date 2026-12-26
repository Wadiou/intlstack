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

import { config, createAppI18n, fr } from "../tests/app.ts";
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
function start(visit: Visit) {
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

async function open(visit: Visit) {
	const history = start(visit);
	await screen.findByText("About");
	return history;
}

const hrefOf = (name: string) =>
	screen.getByRole("link", { name }).getAttribute("href");

describe("the links of TanStack", () => {
	it("go to the URL of the language", async () => {
		await open({ url: "/fr" });
		expect(hrefOf("About")).toBe("/fr/about?page=2#team");
	});

	it("have no prefix in the default language", async () => {
		await open({ url: "/" });
		expect(hrefOf("About")).toBe("/about?page=2#team");
	});

	it("follow the prefix setting", async () => {
		await open({ prefix: "always", url: "/en" });
		expect(hrefOf("About")).toBe("/en/about?page=2#team");
	});

	it("leave ignored paths alone", async () => {
		await open({ url: "/fr" });
		expect(hrefOf("API")).toBe("/api/docs");
	});
});

describe("the pages of TanStack", () => {
	it("open from a URL with a language", async () => {
		const history = await open({ url: "/fr/about" });
		await expect(screen.findByText("About page")).resolves.toBeDefined();
		expect(history.location.href).toBe("/fr/about");
	});

	it("open with useNavigate, and the back button returns", async () => {
		const history = await open({ url: "/fr" });
		fireEvent.click(screen.getByRole("button", { name: "Go" }));
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");

		history.back();
		await screen.findByText("Home page");
		expect(history.location.href).toBe("/fr");
	});

	it("open after a redirect", async () => {
		const history = await open({ url: "/fr/old" });
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");
	});
});

describe("an app with its own URL settings", () => {
	it("keeps its basepath", async () => {
		await open({ basepath: "/shop", url: "/shop/fr/about" });
		await screen.findByText("About page");
		expect(hrefOf("About")).toBe("/shop/fr/about?page=2#team");
	});

	it.each([
		["/shop/about?page=2", "/shop/fr/about?page=2"],
		["/shop", "/shop/fr"],
	])("opens %s in French as %s", async (url, expected) => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await open({ basepath: "/shop", url });
		await vi.waitFor(() => expect(history.location.href).toBe(expected));
	});

	it("leaves a URL outside its basepath alone", async () => {
		// "/shopping" starts with "/shop", but it is another app.
		document.cookie = "LOCALE=fr; Path=/";
		const history = await open({ basepath: "/shop", url: "/shopping" });
		await vi.waitFor(() => expect(title()).toBe("Boutique"));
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
		await open({ rewrite, url: "/fr/about-us" });
		await screen.findByText("About page");
		expect(hrefOf("About")).toBe("/fr/about-us?page=2#team");
	});
});

function AppWrap({ children }: { readonly children: ReactNode }) {
	const t = useTranslations();
	return <main aria-label={t("title")}>{children}</main>;
}

describe("the provider", () => {
	it("is added, so the pages have their translations", async () => {
		await open({ url: "/fr" });
		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("is around the Wrap of the app, which can translate too", async () => {
		await open({ url: "/fr", Wrap: AppWrap });
		const main = screen.getByRole("main", { name: "Boutique" });
		expect(main.contains(screen.getByRole("heading"))).toBeTruthy();
	});
});

const title = () => screen.getByRole("heading").textContent;

describe("the first language", () => {
	it("is the one of the URL, before the saved one", async () => {
		document.cookie = "LOCALE=en; Path=/";
		const history = await open({ url: "/fr/about" });
		expect(title()).toBe("Boutique");
		expect(history.location.href).toBe("/fr/about");
	});

	it("is the saved one, and the URL gets it", async () => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await open({ url: "/about?page=2" });
		expect(title()).toBe("Boutique");
		await vi.waitFor(() =>
			expect(history.location.href).toBe("/fr/about?page=2"),
		);
	});

	it("is the one of the browser when none is saved", async () => {
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA", "en"]);
		const history = await open({ url: "/about" });
		expect(title()).toBe("Boutique");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
	});

	it("is kept when the URL gets its right form", async () => {
		document.cookie = "LOCALE=fr; Path=/";
		const history = await open({ url: "/en/about?page=2" });
		await vi.waitFor(() => expect(history.location.href).toBe("/about?page=2"));
		expect(title()).toBe("Shop");
	});

	it("stays in the URL when it could be lost without it", async () => {
		// Nothing was saved before, so this browser may refuse cookies. "/about" would be in French again.
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr"]);
		const history = await open({ url: "/en/about" });
		await vi.waitFor(() => expect(document.cookie).toBe("LOCALE=en"));
		expect(title()).toBe("Shop");
		expect(history.location.href).toBe("/en/about");
	});

	it("is the default one when the app has none of the others", async () => {
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["de"]);
		const history = await open({ url: "/about" });
		expect(title()).toBe("Shop");
		expect(history.location.href).toBe("/about");
	});

	it("is waited for, so no other language is shown before it", async () => {
		const account = Promise.withResolvers<string>();
		const messages = Promise.withResolvers<typeof fr>();
		const read = vi.fn<() => Promise<string>>(() => account.promise);
		const french = vi.fn<() => Promise<typeof fr>>(() => messages.promise);
		const persist = [
			custom({ client: { read, write: () => {} }, server: false }),
		];
		start({ french, persist, url: "/about" });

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
const accountWith = (saved: Promise<string> | string) => {
	const write = vi.fn<(locale: string) => void>();
	const place = custom({
		client: { read: () => saved, write },
		server: false,
	});
	return { persist: [place], write };
};

describe("the language of the first URL", () => {
	it("is saved when the reader had another one", async () => {
		const { persist, write } = accountWith("fr");
		await open({ persist, url: "/en/about" });
		await vi.waitFor(() => expect(write).toHaveBeenCalledWith("en"));
	});

	it("is not saved again when the reader already has it", async () => {
		const { persist, write } = accountWith("fr");
		await open({ persist, url: "/fr/about" });
		await act(async () => screen.findByText("About page"));
		expect(write).not.toHaveBeenCalled();
	});
});

const click = (name: string) =>
	fireEvent.click(screen.getByRole("button", { name }));

describe("changing the locale with a button", () => {
	it("changes the texts, the URL and the links", async () => {
		const history = await open({ url: "/about?page=2" });
		click("Français");
		await vi.waitFor(() => expect(title()).toBe("Boutique"));
		await vi.waitFor(() => {
			expect(history.location.href).toBe("/fr/about?page=2");
			expect(hrefOf("About")).toBe("/fr/about?page=2#team");
		});
	});

	it("removes the locale from the URL for the default one", async () => {
		const history = await open({ url: "/fr/about" });
		click("English");
		await vi.waitFor(() => {
			expect(history.location.href).toBe("/about");
			expect(hrefOf("About")).toBe("/about?page=2#team");
		});
	});

	it("keeps the basepath", async () => {
		const history = await open({ basepath: "/shop", url: "/shop/about" });
		click("Français");
		await vi.waitFor(() =>
			expect(history.location.href).toBe("/shop/fr/about"),
		);
	});

	it("changes the links of a page whose URL has no locale", async () => {
		const history = await open({ url: "/api/docs" });
		click("Français");
		await vi.waitFor(() =>
			expect(hrefOf("About")).toBe("/fr/about?page=2#team"),
		);
		expect(history.location.href).toBe("/api/docs");
	});

	it("adds no history entry", async () => {
		const history = await open({ url: "/about" });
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
		const history = await open({ persist, url: "/about" });
		click("Français");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
		expect(write).toHaveBeenCalledExactlyOnceWith("fr");
	});

	it("keeps the URL until the messages are loaded", async () => {
		const messages = Promise.withResolvers<typeof fr>();
		const history = await open({
			french: () => messages.promise,
			url: "/about",
		});
		click("Français");
		await act(async () => {});
		expect([title(), history.location.href]).toStrictEqual(["Shop", "/about"]);

		await act(async () => messages.resolve(fr));
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));
		expect(title()).toBe("Boutique");
	});
});

describe("the back button, after the locale changed", () => {
	it("goes to the previous page, in the current locale", async () => {
		const history = await open({ url: "/" });
		click("Go");
		await screen.findByText("About page");
		click("Français");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr/about"));

		history.back();
		await screen.findByText("Home page");
		await vi.waitFor(() => expect(history.location.href).toBe("/fr"));
		expect(title()).toBe("Boutique");

		// The next page is still there.
		history.forward();
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");
	});

	it("leaves a URL that is already in the current locale", async () => {
		// Nothing was saved before, so "/en" stays: this browser may refuse cookies.
		vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr"]);
		const history = await open({ url: "/en" });
		click("Go");
		await screen.findByText("About page");

		history.back();
		await screen.findByText("Home page");
		await act(async () => {});
		expect(history.location.href).toBe("/en");
	});
});
