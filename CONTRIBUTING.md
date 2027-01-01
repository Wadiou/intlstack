# Naming and responsibilities

Start with a call site. A reader should be able to tell who owns the data, what can change and what an awaited call has finished. Keep familiar names such as `t`, `format.number` and `useLocale`. Apply these conventions to new work and to nearby internals when they obscure behavior.

## Follow a locale change

| Owner | Responsibility | Where it ends |
| --- | --- | --- |
| Catalog | Shares message sources and downloads. `forLocale` binds translation and formatting to one locale. | A request, job or email can use the result independently. |
| Core state | Loads the fallback chain and publishes a snapshot. | `i18n.setLocale` can finish after a newer call supersedes it. Read `i18n.locale` for the active language. |
| Routing | Matches a URL, chooses providers, and calculates a destination. | `client.changeLocale` attempts to save the choice and returns a URL. The caller decides whether to open it. |
| Browser persistence | Orders writes for each provider within one router. | Two paths targeting the same storage should share the provider's `client` object. |
| Framework adapter | Connects the locale action to navigation, revalidation or a refresh. | Document what the framework can actually await. Scheduling a render and finishing a loader are different events. |

For asynchronous APIs, describe the success result, what happens on failure and which operation wins if two overlap. Cover the distinction in a caller-facing spec. A useful routing case is a second navigation that needs no write but still supersedes the first.

## Choose names by effect

- Use `define` for declarations such as `defineConfig` and `defineRouting`. Use `create` for constructing a catalog, translator or other instance.
- Use `get` for direct access, `find` for a lookup and `resolve` for applying rules. Spell out side effects in the contract. For example, `findLocale` reads providers while `resolveUrl` can also save a preference.
- Distinguish `load` for fetching messages, `set` for changing owned state and `save` for persisting a choice. Keep `read` and `write` for an individual storage provider.
- Use `is`, `has` or `can` for predicates. Name values for their contents, such as `pendingLocale` for a locale and `isLoading` for a boolean. The public `pending` field currently holds a locale or `undefined`.
- Use short names within a small scope. Across an `await`, distinguish the captured `requestId` from the changing `latestRequestId`. Prefer `pathSettings` over `forPath` when the value is an object.

## Types and data shapes

Use `Options` for new factory inputs and `Props` for React component inputs. Keep `Settings` for the input to `defineConfig` and `Config` for its checked result with defaults applied. Use `State` for the owner’s working data and `Snapshot` for a published view. A provider supplies operations. A result describes their outcome.

Name local variables when the same public property carries different shapes.

```ts
const { messages: messagesByLocale } = await catalog.forLocale("fr");
const { messages: resolvedMessages } = i18n.getSnapshot();
```

The first value preserves language boundaries for hydration. The second includes fallback content in one tree. Keep the original language available to the translator for plural selection.

## Files and comments

Use kebab-case filenames. Keep behavior beside its owner, runtime specs in `*.spec.ts` or `*.spec.tsx`, and type tests in `*.tst.ts` or `*.tst.tsx`. Use `*.types.ts` when several modules share a contract. Use `*.wiring.ts` to connect implementations where that separation helps.

Keep a helper local until another caller needs the same rule. Extract a module when it owns a distinct lifetime or policy, such as ordering browser writes or collecting cookies for one server response. Give it a specific name. Keep framework imports inside the adapter.

Explain why an ordering check, fallback or compatibility constraint exists. For example, a reader needs to know that the same locale can be requested twice, so comparing locale strings cannot identify the winning request. Let the code show how the comparison works.

## Check the public surface

Start at the package’s `exports` map and follow re-exports. Next and React Router supply their own `I18nProvider` and props. Check the component and its types together. A published subpath can serve internal consumers, as `intlstack/utils` and `@intlstack/react/adapter` do.

Run the affected package’s tests and type checks. Check downstream adapters and gzip sizes when shared code changes. For a public rename, review imports, examples, documentation and migration cost together.

## Measure runtime changes

Run `pnpm bench:runtime` in `packages/core` for translations and number formatting with loaded messages.
Run `pnpm bench:bundles` there for registration and locale switches. Both scripts report the median time
per operation across nine samples after two warmups. Compare several runs on the same machine and Node version.
Neither script measures network latency or the first render.
