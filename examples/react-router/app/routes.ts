import { route, type RouteConfig } from "@react-router/dev/routes";

export default [
	route(":locale?", "home.tsx"),
	route(":locale?/about", "about.tsx"),
] satisfies RouteConfig;
