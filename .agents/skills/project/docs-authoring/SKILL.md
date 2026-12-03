---
name: docs-authoring
description: Follow best practices, writing standards, page titles, sidebar icons, and MDX components for authoring documentation. Use when writing, editing, or renaming MDX/markdown documentation files.
---

# Docs Authoring

This skill explains how agents must author documentation in this project: page title constraints, sidebar icons, writing standards, and MDX formatting.

---

## Agent Directives

1. **Docs first, code second** — find and read relevant `.mdx` under `apps/docs-dev/content/tmp/` before scaffolding.
2. **Treat code as truth** — plans and explanations describe the code; read the code first.
3. **Navigate via `meta.json`** — sidebar order, section titles, and **icons** on section/subsection folders (see [Sidebar Icons](#sidebar-icons)).
4. **Title conventions** — see [Page & Sidebar Titles](#page--sidebar-titles) when editing frontmatter.
5. **Commits** — docs content under `content/tmp/` is gitignored, so only skill and app changes are committed. Use Conventional Commits.

---

## Page & Sidebar Titles

Fumadocs uses frontmatter **`title`** for H1 and sidebar. Keep **~4–8 words**: concise **and** meaningful alone. Longer context → `description` or body. When trimming, drop redundancy (folder context, `(planning)`, chapter prefixes) — not words that define the topic.

### Do

| Practice | Example |
|----------|---------|
| Short noun phrases | `Backend scaling architecture`, `Launch roadmap` |
| Topic names | `Message engine design` |
| Match hub Card to page `title` | Card `Launch roadmap` → page `title: "Launch roadmap"` |
| Folder `meta.json` `title` aligned with hub | folder `title` matches the hub `index.mdx` title |
| Sidebar `icon` on the four top-level sections only | `"icon": "Sparkles"` on `plan`; not on nested folders or leaf pages |

### Don't

| Avoid | Prefer instead |
|-------|----------------|
| `Comprehensive Guide to …` | `Backend scaling architecture` |
| Long parenthetical stacks | Name the topic; detail in `description` |
| Redundant `Guide` suffix | `Message engine design` |
| Ultra-short labels (`Gate`, `Locale`) | `Wizard gate`, `Locale workflow` |
| Over-shortening (`SEO & head`) | `SEO & head management` |
| Sidebar abbreviations | `Middleware & server functions` not `server fn` |
| Title Case Every Word | Sentence-style: `Auth route redirects` |

### When Renaming Titles

1. Update `.mdx` frontmatter `title` (and `description` if needed).
2. Align hub **Card** labels and folder `meta.json` `title`.
3. Update in-section link text that mirrored the old title.
4. Do **not** change URL slugs unless a restructure runbook explicitly requires it.

---

## Sidebar Icons

Icons in the sidebar are only for the top-level sections (`prd`, `plan`, `explain`, `handoffs`). Nested folders and leaf pages have none, so every row below a section lines up.

- **Rule**: Set `"icon"` using a PascalCase Lucide icon string name (e.g., `Rocket`) on the section's own `meta.json` file.
- **Top-Level Sections**: Always set a representative icon (e.g. `Sparkles` for Plan) and `"defaultOpen": true`, so the four roots start open and show their pages.
- **Nested folders and leaf pages**: no icon and no `defaultOpen`, so they start closed. The `defaultOpen` and the icon belong to the root sections only.
- *For detailed navigation configuration and meta schemas, refer to the **docs-structure** skill.*

---

## Authoring Standards

| Rule | Detail |
| ---- | ------ |
| **Single-Page Default** | Always keep docs/plans/explanations/handoffs on a single consolidated MDX page by default. Do **NOT** split into multiple files/subroutes unless exceeding **~500 lines** or explicitly instructed by the user. |
| **Code first** | Read matching code source files + README before writing |
| **No empty pages** | No Callout-only stubs in `apps/docs-dev` |
| **MDX safety** | `` `{-$locale}` `` in inline code only — never bare `{-$locale}` |
| **Code Block Language Safety** | Never use unsupported language tags like `env` in fenced code blocks (which crash the Shiki highlighter in Fumadocs MDX). Use standard tags such as `bash`, `sh`, `ini`, `text`, `ts`, `tsx`, `json`, `yaml`. |
| **Enhance over copy-paste** | README is source material; use `Steps`, tables, cross-links |
| **Diagrams use Mermaid** | Flow and architecture diagrams → fenced ` ```mermaid ` blocks — not ASCII art in ` ```text ` |

---

## MDX Components (No Imports in Content)

| Component | Usage |
|-----------|--------|
| `<Cards>` / `<Card>` | Hub grids; `icon="Mail"` (Lucide string) |
| `<Callout>` | Notes, warnings |
| `<Tabs>` / `<Tab>` | Tabbed content |
| `<Steps>` / `<Step>` | Numbered steps |
| `<Mermaid>` | Available in MDX; prefer fenced ` ```mermaid ` blocks in content (see below) |

---

## Mermaid diagrams

Use **fenced Mermaid code blocks** for request flows, architecture, and state diagrams. Do **not** draw ASCII box/arrow diagrams in ` ```text ` fences.

**Syntax:** open a markdown code fence with the `mermaid` language tag:

````markdown
```mermaid
sequenceDiagram
  participant Client
  participant API as Backend (Hono)

  Client->>API: POST /resource
  API-->>Client: 200 OK
```
````

### Diagram types

| Type | Use for |
|------|---------|
| `sequenceDiagram` | Multi-party request/response flows (client → API → DB, presigned uploads, auth) |
| `flowchart TD` / `graph TD` | Layered architecture, branching pipelines, error paths |

### Conventions

- **Participant labels:** `participant API as Backend (Hono)` when the id is short but the label needs context.
- **Notes:** `Note over A, B: text<br/>line break` for inline annotations.
- **Numbering:** optional `autonumber` at the top of `sequenceDiagram` for step-by-step walkthroughs.
- **Styling:** optional `classDef` + `:::class` on nodes in `flowchart` diagrams (color the nodes by role).

Fumadocs renders fenced ` ```mermaid ` blocks via the shared MDX pipeline (`remarkMdxMermaid` in `source.config.ts`). The `<Mermaid>` component exists but fenced blocks match existing docs and need no imports in content files.

---

## How to Add a New Page

1. **Create File**: Create a leaf `{slug}.mdx` or a folder `index.mdx` for subsections. Define frontmatter `title` and `description`.
2. **Page & Sidebar Titles**: Keep the title short (4-8 words) and concise.
3. **Cross-link**: Link related pages using root-relative paths: `[Launch roadmap](/plan/launch-roadmap)`.
4. **Update Navigation**: Add the new file slug to the parent folder's `meta.json` `pages` array (refer to the **docs-structure** skill for navigation file schemas).

---

## Related Skills

- **docs-structure** — folder mapping, routing rules, app setup, and `meta.json` navigation trees.
- **plan** — structure and rules for creating plans in the `apps/docs-dev` sandbox.
- **handoff** — how to track multi-phase progress and hand off between agent sessions.
