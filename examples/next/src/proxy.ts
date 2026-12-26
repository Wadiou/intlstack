import { createI18nProxy } from "@intlstack/next/proxy";

import { routing } from "./routing.ts";

export const proxy = createI18nProxy(routing);

/** Not the API, the files of Next, or a file such as "/logo.png". */
export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
