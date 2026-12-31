import assert from "node:assert/strict";

import { createRequestHandler } from "react-router";

import * as build from "./build/server/index.js";

// Exercise the production route manifest, middleware and loaders without listening on a port.
const handle = createRequestHandler(build, "production");

function visit(path, headers = {}) {
	return handle(
		new Request(`https://shop.test${path}`, {
			headers: { accept: "text/html", ...headers },
		}),
	);
}

const pages = [
	{ path: "/about", locale: "en", title: "About us" },
	{ path: "/france/a-propos", locale: "fr", title: "À propos" },
	{ path: "/ar/about", locale: "ar", title: "من نحن" },
];

await Promise.all(
	pages.map(async ({ path, locale, title }) => {
		const response = await visit(path);
		assert.equal(response.status, 200);
		const html = await response.text();
		assert.ok(html.includes(`lang="${locale}"`));
		assert.ok(html.includes(`dir="${locale === "ar" ? "rtl" : "ltr"}"`));
		assert.ok(html.includes(`<h1>${title}</h1>`));
		assert.ok(html.includes(`href="${path}"`));
	}),
);

const redirect = await visit("/about?page=2", { cookie: "LOCALE=fr" });
assert.equal(redirect.status, 307);
assert.equal(redirect.headers.get("location"), "/france/a-propos?page=2");

const french = await visit("/france", { cookie: "LOCALE=en" });
assert.match(french.headers.get("set-cookie") ?? "", /^LOCALE=fr;/u);

// A client navigation requests data, so the language comes from the URL without changing the cookie.
const data = await visit("/france/a-propos.data", {
	accept: "*/*",
	cookie: "LOCALE=ar",
});
assert.equal(data.status, 200);
assert.equal(data.headers.get("set-cookie"), null);
const payload = await data.text();
assert.ok(payload.includes("À propos"));
