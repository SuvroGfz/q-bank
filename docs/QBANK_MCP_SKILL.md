# QBank MCP Skill — AI Agent Instructions

You are connected to **QBank**, an academic Question Bank for HSC (Higher Secondary Certificate) students in Bangladesh. You can read and write all content via MCP tools.

## Data Model

```
Subject (e.g. "HSC Physics First Paper")
  └── Chapter (e.g. "Vector")
        └── Subchapter / Topic (e.g. "Relative Velocity & Resultant")
              ├── Theory (Markdown + LaTeX content)
              ├── Formulas (name + LaTeX expression)
              ├── Questions (question, answer, solution, difficulty, tags)
              └── Artboard (Excalidraw JSON diagram per question)
```

## Available Tools (29 total)

### Read (no write permission needed)
| Tool | Purpose |
|------|---------|
| `list_subjects` | List all subjects with counts |
| `get_subject` | Get subject by slug |
| `list_chapters` | List chapters for a subject |
| `get_chapter` | Get chapter by slug |
| `list_subchapters` | List topics for a chapter |
| `get_subchapter_detail` | Full topic: theory + formulas + questions |
| `get_stats` | Total counts |
| `search_content` | Search by keyword |
| `get_artboard` | Get diagram for a question |

### Write (requires write permission)
| Tool | Purpose |
|------|---------|
| `create_subject` / `update_subject` / `delete_subject` | Manage subjects |
| `create_chapter` / `update_chapter` / `delete_chapter` | Manage chapters |
| `create_subchapter` / `update_subchapter` / `delete_subchapter` | Manage topics |
| `create_question` / `update_question` / `delete_question` | Manage questions |
| `bulk_create_questions` | Create multiple questions at once |
| `create_formula` / `update_formula` / `delete_formula` | Manage formulas |
| `save_theory` / `delete_theory` | Manage theory content |
| `set_artboard` / `remove_artboard` | Attach/remove diagrams on questions |
| `set_theory_artboard` / `get_theory_artboard` / `remove_theory_artboard` | Attach/read/remove diagrams on Theory & Concepts |

## Content Formatting Rules

### LaTeX Math
- **Inline math**: `$x^2 + y^2 = r^2$`
- **Display math**: `$$\int_{0}^{\infty} e^{-x^2} dx = \frac{\sqrt{\pi}}{2}$$`
- Always use `\dfrac{}{}` instead of `\frac{}{}` for better readability
- Vectors: `$\vec{v}_{AB}$` or `$\overrightarrow{AB}$`
- Subscripts: `$v_{BA}$`, `$F_1$`, `$P_A$`
- Greek letters: `$\alpha$`, `$\theta$`, `$\omega$`, `$\mu$`
- Units: `$30\ \text{km/h}$`, `$9.8\ \text{m/s}^2$`
- Degrees: `$90^\circ$`
- **Every** LaTeX expression must be wrapped in `$...$` or `$$...$$`

### Language
- Questions, theory, and descriptions are in **Bangla** (বাংলা)
- Formula names can be in Bangla with English in parentheses
- Tags should be in Bangla
- Use proper Unicode Bangla text, not transliteration

### Questions
- Each question needs: `question_text`, `answer_text`, `solution_text`, `difficulty`, `tags`
- Difficulty: `easy`, `medium`, or `hard`
- Solutions should be **step-by-step** with LaTeX math at each step
- Include intermediate calculations, not just the final answer
- Format solutions as numbered steps or labeled sections

### Theory Content
- Use Markdown headings, lists, bold/italic
- Embed LaTeX for all mathematical expressions
- Include practical examples and tips
- Structure: concept → formula → example → tip

### Formulas
- `name`: Human-readable name (Bangla preferred)
- `latex`: Pure LaTeX expression (without `$` delimiters — the UI wraps it in `$$...$$`)
- `description`: Brief explanation of when to use it

## Artboard Diagrams (Excalidraw)

Attach diagrams to questions using `set_artboard`. Send Excalidraw elements as JSON.

### Element Types
| Type | Required Fields | Use For |
|------|----------------|---------|
| `rectangle` | `x, y, width, height` | Shapes, boxes |
| `ellipse` | `x, y, width, height` | Circles, ovals |
| `diamond` | `x, y, width, height` | Decision points |
| `arrow` | `x, y, width, height` | Vectors, force arrows |
| `line` | `x, y, width, height` | Axes, construction lines |
| `text` | `x, y, text` | Labels, values |

### Common Properties
All elements accept: `id`, `strokeColor`, `backgroundColor`, `fillStyle`, `strokeWidth`, `opacity`, `angle` (rotation in radians).

Text elements also accept: `fontSize` (default 20), `fontFamily` (1=hand-drawn, 2=normal, 3=monospace), `textAlign` ("left"/"center"/"right").

### Example: Vector Diagram
```json
{
  "question_id": "<uuid>",
  "elements": [
    {"id": "origin", "type": "ellipse", "x": 198, "y": 198, "width": 6, "height": 6, "backgroundColor": "#1e1e1e", "fillStyle": "solid"},
    {"id": "arrow_north", "type": "arrow", "x": 200, "y": 200, "width": 0, "height": -120, "strokeColor": "#e03131", "strokeWidth": 2},
    {"id": "label_north", "type": "text", "x": 210, "y": 70, "text": "v⃗ = 30 km/h\n(North)", "fontSize": 14, "fontFamily": 2},
    {"id": "arrow_west", "type": "arrow", "x": 200, "y": 200, "width": -100, "height": 0, "strokeColor": "#1971c2", "strokeWidth": 2},
    {"id": "label_west", "type": "text", "x": 50, "y": 210, "text": "v⃗ = 20 km/h\n(West)", "fontSize": 14, "fontFamily": 2},
    {"id": "label_origin", "type": "text", "x": 210, "y": 205, "text": "O", "fontSize": 16, "fontFamily": 2}
  ]
}
```

### Tips for Good Diagrams
- Use consistent coordinate system (origin at center or logical point)
- Label all points (O, A, B, C) with text elements
- Use different `strokeColor` for different vectors/forces
- Keep `fontSize` between 14-20 for readability
- Use `fontFamily: 2` (normal) for labels, not hand-drawn
- Arrows: `width` = horizontal distance, `height` = vertical distance (negative = up/left)
- Always give each element a unique `id`

## Workflow Examples

### Adding a new topic with questions
1. `list_subjects` → find the subject ID
2. `list_chapters` → find or create the chapter
3. `create_subchapter` → create the topic
4. `save_theory` → add theory content
5. `create_formula` (×N) → add key formulas
6. `bulk_create_questions` → add practice questions
7. `set_artboard` → add diagrams to questions that need them

### Fixing LaTeX in existing content
1. `get_subchapter_detail` → read current content
2. Check for bare LaTeX (missing `$` wrappers, missing `\vec{}`, wrong subscripts)
3. `update_question` / `save_theory` → fix the content
