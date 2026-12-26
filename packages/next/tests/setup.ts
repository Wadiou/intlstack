import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

configure({ reactStrictMode: true });
afterEach(() => {
	cleanup();
	// A visit saves its language, so the next test would start with it.
	if (typeof document !== "undefined") {
		document.cookie = "LOCALE=; Path=/; Max-Age=0";
	}
});
