import { createElement, Fragment, useEffect, useState } from "react";

import type { Wrap } from "./create-wrap.ts";

/**
 * Delays the first client-only render until locale detection finishes.
 *
 * @internal
 * @param Wrapped - The router with its provider
 * @param ready - The initial locale change
 * @returns A component that waits before mounting the router
 */
export function waitForLocale(Wrapped: Wrap, ready: Promise<void>): Wrap {
	return ({ children }) => {
		const [isReady, setIsReady] = useState(false);
		useEffect(() => {
			void ready.then(() => setIsReady(true));
		}, []);

		return isReady
			? createElement(Wrapped, undefined, children)
			: createElement(Fragment);
	};
}
