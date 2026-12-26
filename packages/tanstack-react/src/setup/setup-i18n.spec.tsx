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
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { config, i18nIn } from "../../tests/app.ts";
import { defineRouting, type PrefixMode, useTranslations } from "../index.ts";
import { setupI18n } from "./setup-i18n.ts";

type Visit = {
	readonly url: string;
	readonly locale: "en" | "fr";
	readonly prefix?: PrefixMode;
	readonly basepath?: string;
	readonly rewrite?: LocationRewrite;
	readonly Wrap?: (props: { children: ReactNode }) => ReactElement;
};

function Layout() {
	const navigate = useNavigate();
	const t = useTranslations();
	return (
		<>
			<Link hash="team" search={{ page: 2 }} to="/about">
				About
			</Link>
			<Link to="/api/docs">API</Link>
			<button onClick={() => navigate({ to: "/about" })} type="button">
				Go
			</button>
			<h1>{t("title")}</h1>
			<Outlet />
		</>
	);
}

/** A small app with real routes, opened at a URL. */
async function open(visit: Visit) {
	const { url, locale, prefix, basepath, rewrite, Wrap } = visit;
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

	const routing = defineRouting({ config, ignore: ["/api"], prefix });
	setupI18n({ i18n: i18nIn(locale), router, routing });

	render(<RouterProvider router={router} />);
	await screen.findByText("About");
	return history;
}

const hrefOf = (name: string) =>
	screen.getByRole("link", { name }).getAttribute("href");

describe("the links of TanStack", () => {
	it("go to the URL of the language", async () => {
		await open({ locale: "fr", url: "/fr" });
		expect(hrefOf("About")).toBe("/fr/about?page=2#team");
	});

	it("have no prefix in the default language", async () => {
		await open({ locale: "en", url: "/" });
		expect(hrefOf("About")).toBe("/about?page=2#team");
	});

	it("follow the prefix setting", async () => {
		await open({ locale: "en", prefix: "always", url: "/en" });
		expect(hrefOf("About")).toBe("/en/about?page=2#team");
	});

	it("leave ignored paths alone", async () => {
		await open({ locale: "fr", url: "/fr" });
		expect(hrefOf("API")).toBe("/api/docs");
	});
});

describe("the pages of TanStack", () => {
	it("open from a URL with a language", async () => {
		const history = await open({ locale: "fr", url: "/fr/about" });
		await expect(screen.findByText("About page")).resolves.toBeDefined();
		expect(history.location.href).toBe("/fr/about");
	});

	it("open with useNavigate, and the back button returns", async () => {
		const history = await open({ locale: "fr", url: "/fr" });
		fireEvent.click(screen.getByRole("button", { name: "Go" }));
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");

		history.back();
		await screen.findByText("Home page");
		expect(history.location.href).toBe("/fr");
	});

	it("open after a redirect", async () => {
		const history = await open({ locale: "fr", url: "/fr/old" });
		await screen.findByText("About page");
		expect(history.location.href).toBe("/fr/about");
	});
});

describe("an app with its own URL settings", () => {
	it("keeps its basepath", async () => {
		await open({ basepath: "/shop", locale: "fr", url: "/shop/fr/about" });
		await screen.findByText("About page");
		expect(hrefOf("About")).toBe("/shop/fr/about?page=2#team");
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
		await open({ locale: "fr", rewrite, url: "/fr/about-us" });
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
		await open({ locale: "fr", url: "/fr" });
		expect(screen.getByRole("heading").textContent).toBe("Boutique");
	});

	it("is around the Wrap of the app, which can translate too", async () => {
		await open({ locale: "fr", url: "/fr", Wrap: AppWrap });
		const main = screen.getByRole("main", { name: "Boutique" });
		expect(main.contains(screen.getByRole("heading"))).toBeTruthy();
	});
});
