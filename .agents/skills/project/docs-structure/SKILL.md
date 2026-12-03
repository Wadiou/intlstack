---
name: docs-structure
description: Understand the routing, folder structure, and app configuration of the local docs app (apps/docs-dev). Use when looking for where plans, explanations, PRDs and handoffs live, or how navigation files work.
---

# Docs Structure

This skill explains how the local docs app (`apps/docs-dev`) is structured, where documents are stored, and how navigation is mapped. The public docs site is a separate app (`apps/docs`); this one is for local use and is not deployed.

---

## Where to Find Documentation

All content lives under `apps/docs-dev/content/tmp/` and is gitignored.

| Section | Path | Topics |
|---------|------|--------|
| PRD | `apps/docs-dev/content/tmp/prd/` | Product Requirement Documents and competitor teardowns |
| Plan | `apps/docs-dev/content/tmp/plan/` | Feature playbooks and WIP plans |
| Explain | `apps/docs-dev/content/tmp/explain/` | In-depth architectural and component explanations |
| Handoffs | `apps/docs-dev/content/tmp/handoffs/` | Session handoffs between agent runs |

---

## Docs App Architecture

- **Content:** `apps/docs-dev/content/tmp/` — MDX + `meta.json` (gitignored)
- **Source config:** `apps/docs-dev/source.config.ts` — `defineDocs({ dir: "content/tmp" })`
- **Run:** `pnpm run docs:dev` → `http://localhost:5175` (Vite moves to the next free port if it is taken)
- **Loader:** `src/lib/source.ts` — Fumadocs `loader`, `lucideIconsPlugin()`
- **Layout:** `src/routes/$.tsx` — `DocsLayout` + `docsClientLoader`
- **MDX components:** `src/components/mdx.tsx` — `Card`, `Cards`, `Callout`, `Tabs`, `Steps`, `Mermaid`, `DocsCard`
- `apps/docs-dev/content/index.mdx` is a stub and is not served.

---

## Routes and Files

- Directories under `content/tmp/` map to URL paths (`plan/` → `/plan`, etc.).
- `index.mdx` → section hub: **only** an index (frontmatter plus `<Cards>`). Add a `<Card>` for every route you add, besides listing it in `meta.json`.
- `{slug}.mdx` → leaf page.
- Root nav: `content/tmp/meta.json` — lists the section folders (`prd`, `plan`, `explain`, `handoffs`).

### `meta.json` per folder

```json
{
  "title": "Plan",
  "icon": "Sparkles",
  "defaultOpen": true,
  "pages": ["first-plan", "second-plan"]
}
```

- **`pages`**: Ordered list of slugs (file stem or subfolder name). New pages go at the **end**. Do NOT list `index` in the `pages` array of a folder's `meta.json`. Fumadocs automatically maps the parent folder node to the `index.mdx` page of that directory. Listing `"index"` creates a duplicate child link in the sidebar. Plain strings in `pages` **cannot** carry icons — use the child folder's `meta.json` instead.
- **`title`**, **`defaultOpen`**: folder display and collapse behavior. Only the four root sections (`prd`, `plan`, `explain`, `handoffs`) set `"defaultOpen": true` and an `icon`. Nested folders set neither, so they start closed.
- **`icon`**: PascalCase Lucide icon string name (resolved by `lucideIconsPlugin()` in `src/lib/source.ts`).
- Every `pages` entry must exist as `index.mdx`, `{slug}.mdx`, or a subfolder with content.

---

## Related Skills

- **docs-authoring** — writing style, page titles, sidebar icons, and MDX components.
- **prd** / **explain** / **plan** — structure and rules for each section of the docs app.
- **handoff** — how to track multi-phase progress and hand off between agent sessions.
