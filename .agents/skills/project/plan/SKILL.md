---
name: plan
description: Create and structure feature plans in the local documentation sandbox. Use when asked to plan a feature or create an implementation route.
---

# plan

This skill explains how agents must structure and organize feature plans in `apps/docs-dev`. 

> [!IMPORTANT]
> This skill ONLY covers the *structure and categorization* of plans. For rules on how to author MDX, structure Fumadocs, and edit `meta.json`, you **must** refer to the **docs-structure** and **docs-authoring** skills.

---

## Where to Store Plans

All plans must be stored in the local documentation sandbox under:
**`apps/docs-dev/content/tmp/plan/`**

---

## Adding Plans to `meta.json`

When a new plan is added, its reference must be appended to the **very end** of the `pages` array in `meta.json`. The agent must follow this pattern instead of randomly selecting where to place it.

> [!IMPORTANT]
> **Hub rule:** each section's `index.mdx` is only an index: frontmatter plus a `<Cards>` list, no other content. Every new route needs both an entry in the section's `meta.json` `pages` and a `<Card>` in that `index.mdx`.

---

## Single-Page Default & Plan Structure

> [!IMPORTANT]
> **Single-Page Rule:** Always default to creating a **single, in-depth plan page** (e.g. `apps/docs-dev/content/tmp/plan/feature.mdx`). Do **NOT** split a plan across multiple files or sub-folders unless the single document exceeds **~500 lines** or the user explicitly asks to split it across separate files.

---

## Plan Categories

### 1. Single-Page Plans (Default)
Use by default for features and implementation routes.
- **Structure:** A single in-depth MDX route.
- **Example:** `apps/docs-dev/content/tmp/plan/destructive-dialogs.mdx`
- **Content:** Contains all context, architecture, design decisions, and step-by-step implementation phases in a single consolidated document.

### 2. Multi-Page / Folder Plans (500+ Lines Only)
Only use when a plan exceeds **~500 lines** of content or requires distinct sub-domain documentation (e.g., massive architecture refactor).
- **Structure:** A parent folder containing `index.mdx` and specific subroutes.
- **Example:**
  ```text
  apps/docs-dev/content/tmp/plan/dashboard/
  ├── index.mdx       (Main overview)
  ├── api.mdx         (API design)
  └── components.mdx  (UI components)
  ```

### 3. Expanding Complex Subroutes
If the user asks to expand a specific section of a complex plan (e.g., the API section becomes too complex for a single file), you should **multi-nest it within the same folder** rather than moving it outside. 
- **Refactoring:** Rename `api.mdx` to `api/index.mdx` and add additional subroutes alongside it.
- **Example:**
  ```text
  apps/docs-dev/content/tmp/plan/dashboard/
  ├── index.mdx
  ├── api/
  │   ├── index.mdx       (Was api.mdx)
  │   └── endpoints.mdx   (New in-depth route)
  └── components.mdx
  ```

---

## Plan Depth

When writing the content of a plan, **you must decide the appropriate level of detail**. Evaluate the feature's complexity and choose whether the plan should be:
- **Concise:** For trivial or straightforward changes.
- **Medium Depth:** For standard features that need clear outlines but not exhaustive documentation.
- **High Depth:** For intricate architecture, large features, or highly nuanced edge cases.

Use your best judgment to provide the exact right amount of detail.

---

## Implementation Routes & Phases

The user can demand an **implementation route** containing actionable phases. This route splits the overall plan into small phases, allowing the agent to execute only *one phase at a time* per request.

### For Single-File Plans (Default)
Do **NOT** create a subfolder or separate `implementation.mdx` file if the plan consists only of an index root doc. Include the implementation route and actionable execution phases **inline** within the main plan file (e.g. `apps/docs-dev/content/tmp/plan/feature.mdx`).

### For Multi-Page Complex Plans (500+ Lines or Multiple Sub-pages Only)
If and only if a plan requires distinct multi-page sub-domain documentation (e.g., `components.mdx`, `api.mdx`), place `implementation.mdx` as a sibling subroute inside the plan folder:
```text
apps/docs-dev/content/tmp/plan/dashboard/
├── index.mdx
├── components.mdx
└── implementation.mdx   <-- Actionable phases for complex multi-page plan
```

---

## Execution Rule

- **No premature execution:** Never write, modify, or delete any codebase source files during the planning stage (i.e. while creating or editing plans) unless the user explicitly specifies. The planning phase must be strictly limited to research and plan authoring.
- **Execute one phase per request:** When following an `implementation.mdx` document, do not attempt to complete multiple phases in a single response unless explicitly asked by the user.

---

## Related
- **docs-structure** — folder mapping, routing rules, and `meta.json` navigation trees.
- **docs-authoring** — writing style, page titles, sidebar icons, and MDX components.
- **handoff** — How to track phase completion and hand off between sessions.
