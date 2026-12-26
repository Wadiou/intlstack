import type { NextConfig } from "next";

/** Only files, without a server. `proxy.ts` needs a server, so there is none here. */
const nextConfig: NextConfig = { output: "export" };

export default nextConfig;
