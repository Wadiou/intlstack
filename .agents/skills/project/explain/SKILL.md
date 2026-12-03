---
name: explain
description: Create and structure codebase or architectural explanations in the local documentation sandbox. Use when asked to explain codebase components, design choices, or system logic.
---

# explain

This skill explains how agents must structure and organize explanation pages in `apps/docs-dev`.

> [!IMPORTANT]
> This skill ONLY covers the *structure and categorization* of explanations. For rules on how to author MDX, structure Fumadocs, and edit `meta.json`, you **must** refer to the **docs-structure** and **docs-authoring** skills.

---

## Where to Store Explanations

All explanations must be stored in the local documentation sandbox under:
**`apps/docs-dev/content/tmp/explain/`**

---

## Where to Output Explanations

- **Write in docs, not in chat**: When the user asks you to explain a codebase component, concept, or architecture (or when you are re-explaining), you **must write the explanation to a page in the local documentation sandbox** (`apps/docs-dev/content/tmp/explain/`). Do not output the full explanation directly in the chat window. Instead, write the file, update the navigation, and provide a short summary with a link to the page in your chat response.

---

## Adding Explanations to `meta.json`

When a new explanation is added, its reference must be appended to the **very end** of the `pages` array in `apps/docs-dev/content/tmp/explain/meta.json`. The agent must follow this pattern instead of randomly selecting where to place it.

> [!IMPORTANT]
> **Hub rule:** each section's `index.mdx` is only an index: frontmatter plus a `<Cards>` list, no other content. Every new route needs both an entry in the section's `meta.json` `pages` and a `<Card>` in that `index.mdx`.

---

## Single-Page Default & Explanation Structure

> [!IMPORTANT]
> **Single-Page Rule:** Always default to creating a **single, in-depth explanation page** (e.g. `apps/docs-dev/content/tmp/explain/topic.mdx`). Do **NOT** split an explanation across multiple files or sub-folders unless the single document exceeds **~500 lines** or the user explicitly asks to split it across separate files.

---

## Explanation Categories

### 1. Single-Page Explanations (Default)
Use by default for concepts, architectures, and system walk-throughs.
- **Structure:** A single in-depth MDX route.
- **Example:** `apps/docs-dev/content/tmp/explain/auth-system.mdx`
- **Content:** Contains all context, architecture diagrams, component analysis, and code references in a single consolidated document.

### 2. Multi-Page / Folder Explanations (500+ Lines Only)
Only use when an explanation exceeds **~500 lines** of content or covers distinct sub-systems requiring standalone subroutes.
- **Structure:** A parent folder containing `index.mdx` and specific subroutes.
- **Example:**
  ```text
  apps/docs-dev/content/tmp/explain/auth-flow/
  ├── index.mdx       (Main flow overview)
  ├── sessions.mdx    (Session management & tokens)
  └── providers.mdx   (Third-party OAuth providers)
  ```

---

## Explanation Depth

Evaluate the target system's complexity and choose whether the explanation should be:
- **Concise:** For trivial helpers or small functions.
- **Medium Depth:** For standard classes, custom hooks, or typical API endpoints.
- **High Depth:** For cross-cutting architectures, multi-layered services, complex database schemas, or libraries.

---

## Recommended Structure of an Explanation Page

Every explanation page should follow a clear, logical structure to remain readable and comprehensive:

1. **Context & Overview**: Define what system/component is being explained and why it is structured this way.
2. **Architecture / Flow**: Use Mermaid diagrams or code maps to illustrate how data flows through the system.
3. **Core Components**: List and link to the relevant source files using markdown links (e.g. `[main.ts](file:///absolute/path/to/main.ts)`).
4. **Detailed Analysis**: Walk through the critical sections of code, explaining subtle edge cases, design trade-offs, and behaviors.

---

## Execution Rule

- **No codebase changes:** Creating explanations must not involve adding, modifying, or deleting any codebase source files, unless the user explicitly requests code changes alongside the explanation.

---

## Related
- **docs-structure** — folder mapping, routing rules, and `meta.json` navigation trees.
- **docs-authoring** — writing style, page titles, sidebar icons, and MDX components.

