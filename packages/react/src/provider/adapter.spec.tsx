import { act, renderHook } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../tests/app.ts";
import { useLocale, useTranslations } from "../index.ts";
import { usePageProvider, useLocalizeUrl } from "./adapter.ts";

const localizeUrl = (path: string, locale: string) => `/${locale}${path}`;

describe(usePageProvider, () => {
	it("keeps the destination pending until the router can render the new page", async () => {
		const i18n = createApp();
		let ready = false;
		let finish!: () => void;
		// oxlint-disable-next-line promise/avoid-new -- the test controls when the route can render
		const loading = new Promise<undefined>((resolve) => {
			finish = () => resolve(undefined);
		});

		function Wrapper({ children }: { readonly children: ReactNode }) {
			const [opened, setOpened] = useState(false);
			const page = usePageProvider(
				{ i18n, children, routing: { localizeUrl } },
				async () => () => setOpened(true),
				"/about",
			);
			if (opened && !ready) throw loading;
			return page;
		}

		const { result } = renderHook(useLocale, { wrapper: Wrapper });
		await act(async () => result.current.setLocale("fr"));
		expect(result.current.pending).toBe("fr");
		await act(async () => {
			ready = true;
			finish();
		});
		expect(result.current.pending).toBeUndefined();
	});

	it("keeps the newer request pending and clears it on navigation failure", async () => {
		const i18n = createApp();
		let finish!: () => void;
		let fail!: (error: Error) => void;
		// oxlint-disable-next-line promise/avoid-new -- settle the two requests independently
		const older = new Promise<undefined>((resolve) => {
			finish = () => resolve(undefined);
		});
		// oxlint-disable-next-line promise/avoid-new -- simulate a router rejecting navigation
		const newer = new Promise<undefined>((_resolve, reject) => {
			fail = reject;
		});
		const prepare = vi
			.fn<() => Promise<() => Promise<void>>>()
			.mockResolvedValueOnce(() => older)
			.mockResolvedValueOnce(() => newer);

		function Wrapper({ children }: { readonly children: ReactNode }) {
			return usePageProvider(
				{ i18n, children, routing: { localizeUrl } },
				prepare,
			);
		}

		const { result } = renderHook(useLocale, { wrapper: Wrapper });
		await act(async () => {
			void result.current.setLocale("fr");
		});
		let switching!: Promise<void>;
		await act(async () => {
			switching = result.current.setLocale("en");
		});
		await act(async () => {
			finish();
		});
		expect(result.current.pending).toBe("en");
		await act(async () => {
			fail(new Error("navigation failed"));
			await expect(switching).rejects.toThrow("navigation failed");
		});
		expect(result.current.pending).toBeUndefined();
	});

	it.each(["preparation", "navigation"])(
		"rejects the caller and clears pending when %s throws synchronously",
		async (stage) => {
			const i18n = createApp();
			const error = new Error("cannot navigate");
			const fail = () => {
				throw error;
			};

			const prepare = stage === "preparation" ? fail : async () => fail;

			function Wrapper({ children }: { readonly children: ReactNode }) {
				return usePageProvider(
					{ i18n, children, routing: { localizeUrl } },
					prepare,
				);
			}

			const { result } = renderHook(useLocale, { wrapper: Wrapper });
			await act(async () => {
				await expect(result.current.setLocale("fr")).rejects.toThrow(
					"cannot navigate",
				);
			});
			expect(result.current.pending).toBeUndefined();
		},
	);

	it("settles without navigating when the provider unmounts during a save", async () => {
		const i18n = createApp();
		const navigate = vi.fn<() => void>();
		let saved!: () => void;
		// oxlint-disable-next-line promise/avoid-new -- complete the save after the page has gone
		const saving = new Promise<() => void>((resolve) => {
			saved = () => resolve(navigate);
		});

		function Wrapper({ children }: { readonly children: ReactNode }) {
			return usePageProvider(
				{ i18n, children, routing: { localizeUrl } },
				() => saving,
				"/about",
			);
		}

		const { result, unmount } = renderHook(useLocale, { wrapper: Wrapper });
		let switching!: Promise<void>;
		act(() => {
			switching = result.current.setLocale("fr");
		});
		expect(result.current.pending).toBe("fr");
		unmount();
		saved();
		await switching;
		expect(navigate).not.toHaveBeenCalled();
	});

	it("routes locale requests while the original store supplies live snapshots", async () => {
		const i18n = createApp();
		const navigate = vi.fn<() => void>();
		const prepare = vi
			.fn<(locale: string) => Promise<typeof navigate>>()
			.mockResolvedValue(navigate);

		function Wrapper({ children }: { readonly children: ReactNode }) {
			return usePageProvider(
				{ i18n, children, routing: { localizeUrl } },
				prepare,
			);
		}

		const { result } = renderHook(
			() => ({
				controls: useLocale(),
				title: useTranslations()("title"),
				link: useLocalizeUrl()("/cart"),
			}),
			{
				wrapper: Wrapper,
			},
		);
		await act(async () => result.current.controls.setLocale("fr"));
		expect(prepare).toHaveBeenCalledExactlyOnceWith("fr");
		expect(navigate).toHaveBeenCalledOnce();
		expect(result.current).toMatchObject({ title: "Shop", link: "/en/cart" });
		await act(async () => i18n.setLocale("fr"));
		expect(result.current).toMatchObject({
			title: "Boutique",
			link: "/fr/cart",
		});
	});
});
