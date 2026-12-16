# Build a course

Use Node 22.13+ and npm. From the checkout run `npm ci`, `npm run check`, `npm test` and `npm run build`. Open `dist/map.html` directly. For browser checks install Python Playwright and Google Chrome, then run `python3 tests/browser.py`, `python3 tests/navigation.py` and `python3 tests/reading.py`. All use temporary profiles. They need no live course account.

Use [the complete original example](../examples/map) as a starting template. Copy the folder, give it a unique course ID and edit its lesson files. Run `npm run build -- path/to/course outputs/reader.html`. Use a new target name to preserve a previous build. Outputs contain the entire course, including answers. They support self-study, not secure proctoring. Keep private sources, progress and restricted materials out of version control.

## Format 1

The course.yml manifest contains schema (1), id, positive revision, title, subtitle, examMinutes, glossary, sources, coverage, lessons. IDs start with a lowercase letter and contain lowercase letters, digits or hyphens. The lesson order is the reading order. Each ID selects a sibling file with that name and an .md extension. Each source has a label, optionally an HTTP(S) URL and a list of expected part names. Quote numeric-looking strings in YAML. Record **each** assessed operation in coverage with source, part, skill, lesson and practice (question ID, including mock items). Derive expected parts from the source independently. The compiler cannot know that an entire source was omitted.

Set optional `code` in course.yml for the short identifier in the top left. The full title remains available. For a chapter spanning several lessons set the same `chapter` label on consecutive lesson headers within one group. The sidebar uses the chapter name. Give each lesson a useful question as its title. Leave out `chapter` for a standalone lesson. Keep a worked comparison together when both halves use the same setup. Use headings within the lesson for quick lookup. Chapter practice and quick review draw on the available exercises and recaps.

Each lesson starts with a YAML header between lines of three hyphens. Supply title, goal, minutes and recap. For longer courses give related consecutive lessons the same optional `group` name for headings in the lesson list. A link ending in `#lesson/slope` opens lesson `slope` directly. Write the worked lesson in blank-line separated blocks. The intentionally small Markdown dialect supports ## and ### headings, dash lists, > callouts, double-asterisk bold, backtick code, and code blocks between lines of three tildes. Use separate blocks for separate headings. Use single dollars for inline TeX and double dollars for display blocks. Open Python or R code blocks with ~~~python or ~~~r for offline syntax highlighting in lessons, prompts and solutions. Close with ~~~. Leave traces and output untagged. No empty lines inside fenced content. Use [[id|visible term]] or [[id]] to link glossary reminders. In lesson prose, use [[lesson:slope|Trail grades]] to open another lesson with a return point. Use these links sparingly for short routes. Raw HTML is text. Put a registered interactive block on its own line, e.g. `::lab scale`. Source files never supply executable components.

Use a pipe table for real comparisons. Start and end each line with a pipe, put at least three dashes in each separator cell, and keep the same number of cells per row. Within a cell use plain text, simple inline notation or a single-key glossary link. A literal pipe inside a cell is unsupported.

```text
| Quantity | Unit |
| --- | --- |
| Distance | metres |
| Time | seconds |
```

Use plain paragraphs for the main argument. Mark a short worked calculation with `> [!example]`, a condition that changes the setup with `> [!caution]`, a specific mistake and correction with `> [!error]`, or a central result with `> [!key]`. Follow the marker with a space and the explanation in the same paragraph. Each has a visible label. Use these selectively. Display equations already receive a distinct background.

Follow the lesson with one or more exercise blocks. The first five lines of this example are the directive and YAML fields.

```text
::question
id: detour
kind: guided
title: A new distance
answer: 40
::prompt
A 2 cm path is on a 1:2000 map. Find the ground distance in metres.
::hint
What is one paper centimetre worth in metres?
::solution
One map centimetre represents 2,000 cm = 20 m. Two represent 40 m.
```

Use an informative title when it helps distinguish exercises. For a short question let the prompt do the work. Practice choices give feedback immediately. Select again to clear or choose a different answer. Numeric practice waits for submission. Timed work withholds grading until the attempt ends.

When a timed assessment supplies an aid, add an optional multiline examReference field to course.yml. Use the lesson markup for text, tables and formulas, with no glossary or navigation links. Include only permitted information and check it against the actual aid. Auto-graded marks accept half-point increments. Written items use whole marks.

Use guided (hint required), independent, or exam. Exam questions from all lessons enter a single timed pool. Each lesson needs practice, and each course needs an exam. Set marks (default 1) and include a marking breakdown for written work. For self-marking omit answer and options. For a numerical answer give the number and optional nonnegative absolute tolerance. Specify the unit in the prompt. To grade a choice supply distinct plain-text options and a zero-based answer index. For automatically checked items add a short plain-text `feedback` field explaining what to reconsider on a wrong attempt without giving away the result. This appears after a practice error, including a post-exam retry. Hints and solutions remain closed by default. The computer grades only the selection or final number. The worked answer must justify the whole solution.

## Editing and maintenance

Keep IDs stable on compatible edits. Increment the revision for updates. Change the question ID and update references when its meaning or key changes. Notes, completion and practice for retained IDs survive an upgrade. Timed runs and scroll offsets reset on revision changes. A different course must have a different ID. A copied file may not inherit browser storage. Export progress deliberately before moving, and treat that JSON as private. A newer backup cannot be loaded into an older guide.

Never treat a successful build as a teaching check. See [the author and review workflow](../skills/study-guide/SKILL.md). Recalculate all keys, compare every displayed solution with marking evidence and try a changed condition before release. Verify no private data or external assets are required.
