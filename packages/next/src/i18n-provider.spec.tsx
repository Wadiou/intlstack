import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppI18n, config } from "../tests/app.ts";
import {
	defineRouting,
	I18nProvider,
	Link,
	type RoutingSettings,
	useLocale,
	useTranslations,
} from "./index.ts";

/** Next's router, which only exists inside a real app. */
const next = vi.hoisted(() => ({
	pathname: "/about",
	router: {
		back: vi.fn<() => void>(),
		bfcacheId: "",
		forward: vi.fn<() => void>(),
		prefetch: vi.fn<() => void>(),
		push: vi.fn<() => void>(),
		refresh: vi.fn<() => void>(),
		replace: vi.fn<() => void>(),
	},
}));
vi.mock(import("next/navigation.js"), () => ({
	usePathname: () => next.pathname,
	useRouter: () => next.router,
}));

/** Shows links and a language button, on a page in one locale. */
function open(
	locale: "en" | "fr",
	url: string,
	settings: Partial<RoutingSettings<"en" | "fr">> = {},
) {
	window.history.replaceState(null, "", url);
	next.pathname = window.location.pathname;
	const other = locale === "en" ? "fr" : "en";

	function Page() {
		const { setLocale, pending } = useLocale();
		return (
			<>
				<Link href="/cart?step=2">Cart</Link>
				<Link href={{ pathname: "/cart", query: { step: 3 } }}>Step 3</Link>
				<Link href="https://other.test/cart">Other site</Link>
				<Link href="#top">Top</Link>
				<button
					type="button"
					data-pending={pending}
					onClick={() => setLocale(other)}
				>
					{other}
				</button>
			</>
		);
	}

	render(
		<I18nProvider
			i18n={createAppI18n(locale)}
			routing={defineRouting({ config, ...settings })}
		>
			<Page />
		</I18nProvider>,
	);
	return async () => act(async () => screen.getByRole("button").click());
}

const href = (name: string) => screen.getByText(name).getAttribute("href");

function SwitchToFrench() {
	const { setLocale } = useLocale();
	return (
		<button type="button" onClick={() => setLocale("fr")}>
			French
		</button>
	);
}

function Cart() {
	const t = useTranslations("common");
	const cart = useTranslations("cart");
	return (
		<h1>
			{t("title")} {cart("empty")}
		</h1>
	);
}

describe("page messages", () => {
	it("replaces both namespaces when a new server page arrives", () => {
		const routing = defineRouting({ config });

		const page = (locale: "en" | "fr") => (
			<I18nProvider routing={routing} i18n={createAppI18n(locale)}>
				<Cart />
				<Link href="/cart">Open cart</Link>
			</I18nProvider>
		);
		const { rerender } = render(page("fr"));
		expect(screen.getByRole("heading").textContent).toBe("Boutique Vide");
		expect(href("Open cart")).toBe("/fr/cart");
		rerender(page("en"));
		expect(screen.getByRole("heading").textContent).toBe("Shop Empty");
		expect(href("Open cart")).toBe("/cart");
	});
});

describe(Link, () => {
	it("localizes the visible alias as well as the route and preserves the query", () => {
		render(
			<I18nProvider
				i18n={createAppI18n("fr")}
				routing={defineRouting({ config })}
			>
				<Link href="/internal" as={{ pathname: "/cart", query: { step: 2 } }}>
					Alias
				</Link>
				<Link href="/internal" as="https://other.test/cart">
					External alias
				</Link>
			</I18nProvider>,
		);
		expect(href("Alias")).toBe("/fr/cart?step=2");
		expect(href("External alias")).toBe("https://other.test/cart");
	});

	it("preserves absolute URL objects including their origin, search and hash", () => {
		render(
			<I18nProvider
				i18n={createAppI18n("fr")}
				routing={defineRouting({ config })}
			>
				<Link
					href={{
						protocol: "https:",
						hostname: "other.test",
						pathname: "/cart",
					}}
				>
					External
				</Link>
				<Link href={new URL("https://other.test/cart?q=1#top")}>URL</Link>
			</I18nProvider>,
		);
		expect.soft(href("External")).toBe("https://other.test/cart");
		expect(href("URL")).toBe("https://other.test/cart?q=1#top");
	});

	it("adds the locale of the page to the links of the app only", () => {
		open("fr", "/fr/about");
		expect(href("Cart")).toBe("/fr/cart?step=2");
		expect(href("Step 3")).toBe("/fr/cart?step=3");
		expect(href("Other site")).toBe("https://other.test/cart");
		expect(href("Top")).toBe("#top");
	});

	it("adds nothing for the default locale", () => {
		open("en", "/about");
		expect(href("Cart")).toBe("/cart?step=2");
	});
});

describe("setLocale in Next", () => {
	beforeEach(() => {
		next.router.refresh.mockClear();
		next.router.replace.mockClear();
	});

	it("keeps the latest switch pending while preferences are saved in order", async () => {
		const slow = Promise.withResolvers<undefined>();
		const write = vi
			.fn<() => Promise<void>>()
			.mockReturnValueOnce(slow.promise)
			.mockResolvedValue(undefined);
		const click = open("en", "/about", {
			persist: [{ server: false, client: { read: () => {}, write } }],
		});
		await click();
		await click();
		expect(screen.getByRole("button").dataset.pending).toBe("fr");
		await act(async () => slow.resolve(undefined));
		expect(screen.getByRole("button").dataset.pending).toBeUndefined();
		expect(write).toHaveBeenCalledTimes(2);
		expect(next.router.replace).toHaveBeenCalledOnce();
	});

	it("discards a pending switch after leaving and returning to the same pathname", async () => {
		const slow = Promise.withResolvers<undefined>();
		const routing = defineRouting({
			config,
			persist: [
				{
					server: false,
					client: { read: () => {}, write: () => slow.promise },
				},
			],
		});
		const page = (pathname: string) => {
			next.pathname = pathname;
			window.history.replaceState(null, "", pathname);
			return (
				<I18nProvider i18n={createAppI18n("en")} routing={routing}>
					<SwitchToFrench />
				</I18nProvider>
			);
		};

		const { rerender } = render(page("/about"));
		screen.getByRole("button").click();
		rerender(page("/cart"));
		rerender(page("/about"));
		await act(async () => slow.resolve(undefined));
		expect(next.router.replace).not.toHaveBeenCalled();
	});

	it("saves the locale, and opens the same page in it", async () => {
		const click = open("en", "/about?page=2#prices");
		await click();
		expect(document.cookie).toContain("LOCALE=fr");
		expect(next.router.replace).toHaveBeenCalledExactlyOnceWith(
			"/fr/about?page=2#prices",
			{ scroll: false },
		);
	});

	it.each([
		["/about?q=a%23b&q=2#details", "/fr/about?q=a%23b&q=2#details"],
		["/elsewhere", undefined],
	] as const)(
		"respects navigation to %s while saving the locale",
		async (destination, expected) => {
			const click = open("en", "/about?old=1", {
				persist: [
					{
						server: false,
						client: {
							read: () => {},
							write: async () => {
								await Promise.resolve();
								window.history.replaceState(null, "", destination);
							},
						},
					},
				],
			});
			await click();
			expect(next.router.replace.mock.calls).toStrictEqual(
				expected ? [[expected, { scroll: false }]] : [],
			);
			expect(next.router.refresh).not.toHaveBeenCalled();
		},
	);

	it("removes the locale from the URL when it goes back to the default one", async () => {
		const click = open("fr", "/fr/about");
		await click();
		expect(document.cookie).toContain("LOCALE=en");
		expect(next.router.replace).toHaveBeenCalledExactlyOnceWith("/about", {
			scroll: false,
		});
	});

	it("loads the page again when its URL is the same in every locale", async () => {
		const click = open("en", "/about", { prefix: "never" });
		await click();
		expect(next.router.replace).not.toHaveBeenCalled();
		expect(next.router.refresh).toHaveBeenCalledOnce();
	});
});
