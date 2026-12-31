// @vitest-environment happy-dom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { createRef, type ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { config, createPage, en, fr } from "../tests/app.ts";
import {
	defineRouting,
	I18nProvider,
	Link,
	NavLink,
	useNavigate,
} from "./index.ts";

function openPage(children: ReactNode) {
	const routing = defineRouting({ config, ignore: ["/api"] });
	const i18n = createPage({ locale: "fr", messages: { en, fr } });
	const router = createMemoryRouter(
		[
			{
				path: ":locale/*",
				element: (
					<I18nProvider i18n={i18n} routing={routing}>
						{children}
					</I18nProvider>
				),
			},
		],
		{ basename: "/shop", initialEntries: ["/shop/fr/cart"] },
	);
	render(<RouterProvider router={router} />);
	return router;
}

function href(name: string) {
	return screen.getByRole("link", { name }).getAttribute("href");
}

describe("localized navigation", () => {
	afterEach(cleanup);

	it("localizes paths once and forwards refs, queries and hashes", () => {
		const ref = createRef<HTMLAnchorElement>();
		const router = openPage(
			<>
				<Link ref={ref} to="/cart?step=1#address">
					Address
				</Link>
				<Link to={{ pathname: "/en/cart", search: "?step=2", hash: "#pay" }}>
					Pay
				</Link>
				<Link to="/fr/cart">Cart</Link>
			</>,
		);
		expect(ref.current).toBe(screen.getByText("Address"));
		expect(href("Address")).toBe("/shop/fr/cart?step=1#address");
		expect(href("Pay")).toBe("/shop/fr/cart?step=2#pay");
		expect(href("Cart")).toBe("/shop/fr/cart");
		router.dispose();
	});

	it("leaves relative, ignored and external destinations to the router", () => {
		const router = openPage(
			<>
				<Link to="item">Item</Link>
				<Link to={{ search: "?page=2" }}>Next</Link>
				<Link to="#top">Top</Link>
				<Link to="/api/orders">API</Link>
				<Link to="https://other.test/about">Other</Link>
			</>,
		);
		expect(href("Item")).toBe("/shop/fr/cart/item");
		expect(href("Next")).toBe("/shop/fr/cart?page=2");
		expect(href("Top")).toBe("/shop/fr/cart#top");
		expect(href("API")).toBe("/shop/api/orders");
		expect(href("Other")).toBe("https://other.test/about");
		router.dispose();
	});

	it("uses the localized destination for active styles and exact home matching", () => {
		const router = openPage(
			<>
				<NavLink to="/">Home</NavLink>
				<NavLink to="/?src=cart">Home query</NavLink>
				<NavLink
					to="/cart"
					className={({ isActive }) => (isActive ? "selected" : "")}
				>
					Cart
				</NavLink>
			</>,
		);
		expect(screen.getByText("Home").hasAttribute("aria-current")).toBeFalsy();
		expect(
			screen.getByText("Home query").hasAttribute("aria-current"),
		).toBeFalsy();
		expect(screen.getByText("Cart").getAttribute("aria-current")).toBe("page");
		expect(screen.getByText("Cart").className).toBe("selected");
		router.dispose();
	});

	it("matches an already localized home link exactly unless end is explicitly false", () => {
		const router = openPage(
			<>
				<NavLink to="/fr?src=cart">Home</NavLink>
				<NavLink to={{ pathname: "/en", hash: "#top" }}>Other prefix</NavLink>
				<NavLink to="/fr" end={false}>
					All pages
				</NavLink>
			</>,
		);
		expect(screen.getByText("Home").hasAttribute("aria-current")).toBeFalsy();
		expect(
			screen.getByText("Other prefix").hasAttribute("aria-current"),
		).toBeFalsy();
		expect(screen.getByText("All pages").getAttribute("aria-current")).toBe(
			"page",
		);
		router.dispose();
	});

	it("updates the active link after client navigation", async () => {
		const router = openPage(
			<>
				<Link to="/orders">Open orders</Link>
				<NavLink to="/orders">Orders</NavLink>
			</>,
		);
		await act(async () => {
			fireEvent.click(screen.getByText("Open orders"));
		});
		expect(router.state.location.pathname).toBe("/shop/fr/orders");
		expect(screen.getByText("Orders").getAttribute("aria-current")).toBe(
			"page",
		);
		router.dispose();
	});

	it("passes navigation options and history deltas through", async () => {
		let go: ReturnType<typeof useNavigate> | undefined;

		function Page() {
			go = useNavigate();
			return null;
		}

		const router = openPage(<Page />);
		await act(async () =>
			go?.({ pathname: "/checkout", hash: "#pay" }, { state: { step: 2 } }),
		);
		expect(router.state.location).toMatchObject({
			pathname: "/shop/fr/checkout",
			hash: "#pay",
			state: { step: 2 },
		});
		await act(async () => go?.("/thanks", { replace: true }));
		expect(router.state.location.pathname).toBe("/shop/fr/thanks");
		await act(async () => go?.(-1));
		expect(router.state.location.pathname).toBe("/shop/fr/cart");
		router.dispose();
	});
});
