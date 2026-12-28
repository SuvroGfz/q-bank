export const QBANK_MCP_TOOL_COUNT = 39;
export const QBANK_MCP_READ_TOOL_COUNT = 12;
export const QBANK_MCP_WRITE_TOOL_COUNT = 27;

export const QBANK_MCP_SKILL_MARKDOWN = `---
name: qbank-mcp
description: Read, author, organize, diagram, and manage access for QBank HSC study content (subjects, chapters, topics, theory, formulas, questions, question/solution/theory Excalidraw artboards, and per-subject access control) via the QBank MCP server.
---

# QBank MCP Skill — AI Agent Instructions

You are connected to **QBank**, a bilingual (English + Bangla / বাংলা) academic Question Bank for HSC (grades 11–12) students in Bangladesh. Use the MCP tools below to read, author, update, diagram, and manage access across the syllabus.

## Connection & Authentication

- **Endpoint:** \`https://qbank-neon.vercel.app/api/mcp\` (stateless HTTP JSON-RPC via \`POST\`)
- **Headers (choose one):**
  - \`Authorization: Bearer <API_KEY>\` — Claude Code, Cursor, Claude Desktop, scripts
  - \`X-API-Key: <API_KEY>\` — claude.ai custom connectors (where \`Authorization\` is reserved for OAuth)
- Do **not** pass API keys in URL query parameters or log header values.
- Write tools require an API key with \`write\` permission.

## Data Model

\`\`\`
Subject (access_mode: 'public' | 'restricted')
  ├── subject_access (student grants: user_email, optional user_id — supports pre-signup invites)
  └── Chapter (e.g. "Vector")
        └── Subchapter / Topic (e.g. "Relative Velocity & Resultant")
              ├── Theory (Markdown + LaTeX + optional artboard_data)
              ├── Formulas (name + pure LaTeX + description + order)
              └── Questions (short_id, order, difficulty, question_text, answer_text,
                             solution_text, tags, artboard_data, solution_artboard_data)
\`\`\`

## Available Tools (${QBANK_MCP_TOOL_COUNT} Total — ${QBANK_MCP_READ_TOOL_COUNT} Read, ${QBANK_MCP_WRITE_TOOL_COUNT} Write)

### Read Tools (${QBANK_MCP_READ_TOOL_COUNT})
| Tool | Purpose |
|------|---------|
| \`list_subjects\` | List all subjects with chapter and question counts |
| \`get_subject\` | Get a subject by slug |
| \`list_chapters\` | List chapters for a subject |
| \`get_chapter\` | Get a chapter by subject & chapter slug |
| \`list_subchapters\` | List topics for a chapter |
| \`get_subchapter_detail\` | Full topic: theory, formulas, and questions (includes all artboards) |
| \`get_stats\` | Overall counts (subjects, chapters, questions) |
| \`search_content\` | Keyword search across questions, theory, and formulas |
| \`get_artboard\` | Get the question diagram (\`artboard_data\`) for a question |
| \`get_solution_artboard\` | Get the solution diagram (\`solution_artboard_data\`) for a question |
| \`get_theory_artboard\` | Get the diagram attached to a topic's Theory & Concepts |
| \`list_subject_access\` | View \`access_mode\` and granted student emails for a subject |

### Content Write Tools (18)
| Tool | Purpose |
|------|---------|
| \`create_subject\` / \`update_subject\` / \`delete_subject\` | Manage subjects |
| \`create_chapter\` / \`update_chapter\` / \`delete_chapter\` | Manage chapters |
| \`create_subchapter\` / \`update_subchapter\` / \`delete_subchapter\` | Manage topics |
| \`create_question\` / \`update_question\` / \`delete_question\` | Manage questions |
| \`bulk_create_questions\` | Insert multiple questions into a topic at once |
| \`create_formula\` / \`update_formula\` / \`delete_formula\` | Manage key formulas |
| \`save_theory\` / \`delete_theory\` | Create, update, or delete Theory & Concepts |

### Artboard Write Tools (6)
| Tool | Purpose |
|------|---------|
| \`set_artboard\` / \`remove_artboard\` | Attach or remove a **question** diagram (\`questions.artboard_data\`) |
| \`set_solution_artboard\` / \`remove_solution_artboard\` | Attach or remove a **solution** diagram (\`questions.solution_artboard_data\`) |
| \`set_theory_artboard\` / \`remove_theory_artboard\` | Attach or remove a **theory** diagram (\`theory.artboard_data\`) |

### Subject Access Control Write Tools (3)
| Tool | Purpose |
|------|---------|
| \`set_subject_access_mode\` | Switch subject between \`"public"\` (all active users) and \`"restricted"\` (granted students + admins only) |
| \`grant_subject_access\` | Grant one or more student emails access (works before first sign-in) |
| \`revoke_subject_access\` | Revoke a student email's access to a subject |

> **Cache Eviction:** Every write tool automatically evicts the affected server LRU cache entries, and database triggers bump \`public.cache_invalidation\` so multi-instance servers and clients refresh stale data promptly.

## Shareable URL Patterns

- **Subject:** \`/subjects/<subject_slug>\`
- **Chapter:** \`/subjects/<subject_slug>/<chapter_slug>\`
- **Topic:** \`/subjects/<subject_slug>/<chapter_slug>/<subchapter_slug>\`
- **Single Question:** \`/subjects/<subject_slug>/<chapter_slug>/<subchapter_slug>/q/<order>\`
- **Short Question Link:** \`/q/<short_id>\`
- **Scroll Anchor:** \`/subjects/<subject_slug>/<chapter_slug>/<subchapter_slug>#q-<order>\`

## Content Formatting Rules

### LaTeX Math
- **Inline math:** \`$x^2 + y^2 = r^2$\`
- **Display math:** \`$$\\int_{0}^{\\infty} e^{-x^2} dx = \\dfrac{\\sqrt{\\pi}}{2}$$\`
- Always prefer \`\\dfrac{}{}\` over \`\\frac{}{}\` for readability.
- Vectors: \`$\\vec{v}_{AB}$\`, \`$\\overrightarrow{AB}$\`
- Subscripts: \`$v_{BA}$\`, \`$F_1$\`, \`$P_A$\`
- Greek letters: \`$\\alpha$\`, \`$\\theta$\`, \`$\\omega$\`, \`$\\mu$\`
- Units: \`$30\\ \\text{km/h}$\`, \`$9.8\\ \\text{m/s}^2$\`
- Degrees: \`$90^\\circ$\`
- Wrap **every** mathematical expression in \`$...$\` or \`$$...$$\`. Never leave bare LaTeX commands in prose.

### Language
- Author questions, answers, solutions, theory, descriptions, and tags in **Unicode Bangla (বাংলা)**.
- Formula names may use Bangla with English in parentheses.

### Questions, Solutions & Answers
- Include \`question_text\`, \`answer_text\`, \`solution_text\`, \`difficulty\` (\`easy\` | \`medium\` | \`hard\`), \`tags\`, and \`order\`.
- Write **step-by-step** solutions showing given values, formula, substitutions, intermediate calculations, and final conclusion.
- When a visual derivation, free-body diagram, vector parallelogram, or geometric construction helps explain the **answer/solution**, attach it via \`set_solution_artboard\` (separate from the question's prompt diagram in \`set_artboard\`).
- A question can have a **question diagram** (\`set_artboard\`), a **solution diagram** (\`set_solution_artboard\`), or **both**. If a question is answered purely by diagram, \`solution_artboard_data\` works even with brief or empty \`solution_text\`.

### Formulas
- \`name\`: clear title (Bangla preferred)
- \`latex\`: pure LaTeX **without** surrounding \`$\` delimiters (the UI wraps it in \`$$...$$\`)
- \`description\`: brief usage note

### Theory Content
- Use Markdown headings, lists, and bold emphasis with LaTeX for all math.
- Suggested flow: concept → formula → worked example → exam tip.
- Attach supporting diagrams via \`set_theory_artboard\`.

## Artboard Diagrams (Excalidraw JSON)

Attach diagrams using \`set_artboard\`, \`set_solution_artboard\`, or \`set_theory_artboard\`.

### Supported Element Types
| Type | Required Fields | Use For |
|------|-----------------|---------|
| \`rectangle\` | \`x, y, width, height\` | Boxes, blocks, containers |
| \`ellipse\` | \`x, y, width, height\` | Circles, dots, nodes |
| \`diamond\` | \`x, y, width, height\` | Decision points |
| \`arrow\` | \`x, y, width, height\` | Vectors, force/velocity arrows |
| \`line\` | \`x, y, width, height\` | Axes, construction lines, dashed projections |
| \`text\` | \`x, y, text\` | Point labels (O, A, B, C), values, Bangla notes |

### Recommended Diagram Palette (readable in Light & Dark mode)
- Primary vector: \`#0D9488\` (Teal)
- Secondary vector: \`#C2690A\` (Amber-orange)
- Resultant / net vector: \`#2563EB\` (Blue)
- Angle / arc / highlight: \`#E11D48\` (Rose)
- Dashed construction lines: \`#7C8798\` (\`strokeStyle: "dashed"\`)
- Axes & neutral labels: \`#64748B\`

### Example: Solution Vector Parallelogram (\`set_solution_artboard\`)
\`\`\`json
{
  "question_id": "<question-uuid>",
  "elements": [
    {"id": "origin", "type": "ellipse", "x": 116, "y": 216, "width": 8, "height": 8, "strokeColor": "#64748B", "backgroundColor": "#64748B", "fillStyle": "solid"},
    {"id": "vec_p", "type": "arrow", "x": 120, "y": 220, "width": 160, "height": 0, "strokeColor": "#0D9488", "strokeWidth": 2.5},
    {"id": "vec_q", "type": "arrow", "x": 120, "y": 220, "width": 60, "height": -110, "strokeColor": "#C2690A", "strokeWidth": 2.5},
    {"id": "dash_top", "type": "line", "x": 180, "y": 110, "width": 160, "height": 0, "strokeColor": "#7C8798", "strokeWidth": 1.5, "strokeStyle": "dashed"},
    {"id": "dash_right", "type": "line", "x": 280, "y": 220, "width": 60, "height": -110, "strokeColor": "#7C8798", "strokeWidth": 1.5, "strokeStyle": "dashed"},
    {"id": "vec_r", "type": "arrow", "x": 120, "y": 220, "width": 220, "height": -110, "strokeColor": "#2563EB", "strokeWidth": 3},
    {"id": "lbl_o", "type": "text", "x": 98, "y": 226, "text": "O", "fontSize": 16, "fontFamily": 2, "strokeColor": "#64748B"},
    {"id": "lbl_p", "type": "text", "x": 190, "y": 228, "text": "P", "fontSize": 15, "fontFamily": 2, "strokeColor": "#0D9488"},
    {"id": "lbl_q", "type": "text", "x": 115, "y": 145, "text": "Q", "fontSize": 15, "fontFamily": 2, "strokeColor": "#C2690A"},
    {"id": "lbl_r", "type": "text", "x": 220, "y": 140, "text": "R (লব্ধি)", "fontSize": 15, "fontFamily": 2, "strokeColor": "#2563EB"}
  ]
}
\`\`\`

### Diagram Best Practices
- Give every element a unique \`id\`.
- Use \`fontFamily: 2\` (normal) and \`fontSize\` 14–20 for crisp labels.
- For arrows/lines, \`width\` = Δx, \`height\` = Δy (negative = up / left).
- Leave margin around labels so nothing clips in thumbnails or PDF exports.
- Prefer \`viewBackgroundColor: "transparent"\` so light and dark themes both look clean.

## Common Workflows

### 1. Author a Complete Topic with Diagrams
1. \`list_subjects\` → get \`subject_id\`
2. \`list_chapters\` → get or create chapter via \`create_chapter\`
3. \`create_subchapter\` → create the topic
4. \`save_theory\` (+ optional \`set_theory_artboard\`)
5. \`create_formula\` (×N)
6. \`bulk_create_questions\` (or \`create_question\`)
7. \`set_artboard\` for question prompt diagrams
8. \`set_solution_artboard\` for step-by-step solution diagrams

### 2. Add a Diagram to an Existing Solution
1. \`get_subchapter_detail\` → inspect question UUID & \`solution_text\`
2. Build clear labeled Excalidraw elements
3. \`set_solution_artboard\` with \`question_id\` and \`elements\`
4. Optionally mention "(সমাধানের চিত্র দেখ)" in \`solution_text\` via \`update_question\`

### 3. Manage Subject Access
1. \`list_subjects\` → get \`subject_id\`
2. \`list_subject_access\` → check current mode and granted emails
3. \`set_subject_access_mode\` → \`"restricted"\` or \`"public"\`
4. \`grant_subject_access\` / \`revoke_subject_access\` → update student access (lowercased emails; pending invites auto-link on first sign-in)
`;
