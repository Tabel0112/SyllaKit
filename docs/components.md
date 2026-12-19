# Choose a teaching component

Use the cheapest representation that makes the learner's decision observable. Build a course-specific view first. Promote it only when another case can use the same interaction without inheriting the original lesson's assumptions.

| Need | Component and alternative | Acceptance |
| --- | --- | --- |
| First encounter | Visible heading, explanation and example. A recap alone suits retrieval. | Reader can choose the first step with every disclosure closed. |
| Temporary lookup | Inline term. Keep essential reasoning in prose. | Keyboard opens, Escape returns focus, page context remains. |
| Multi-line algebra | Display math with a nearby explanation. Use inline math for short quantities. | Narrow screen keeps symbols and units legible. |
| Observe proportional change | Scale bar, or two fixed computations | Predict first, compare equal paper lengths. Endpoints give 30 and 120 metres. |
| Distinguish two inputs | Grade triangle, or a ratio table | Axes use the same scale. Fixed rise with twice the run halves grade. Show a flat trail. |
| Trace a changing interval | Trail profile, or compare endpoint calculations | Switch between the entire route and either half. The labelled endpoints explain 10%, 5% and 15% without relying on colour. |
| Compare count thresholds | `::lab trials` for independent binomial trials or `::lab arrivals` for a Poisson process at 0.5 per hour. | Predict which bar switches sides as r rises. The last Poisson bar groups all counts from 10 up. |
| Compare shape and scale | `::lab gammas` for integer shapes 1–5 and scales 2–4. | With shape 3, double scale from 2 to 4. Mean, spread and peak location double. Heights halve at corresponding points. |
| Try a method | Guided or independent exercise. Open marking when reasoning matters. | Hidden help, retry, units, unambiguous scoring and complete key. |
| Return to a gap | Link from a missed retry to a worked example via [review](authoring.md#return-to-the-method-after-a-missed-question). | Keep method and solution hidden separately. Back restores the retry without changing the original score. |
| Test transfer | Separate timed check. Use untimed exercises while learning. | Elapsed time survives reload, marks remain distinct from redo. |

## Extension boundary

Add a trusted React view in src and register its stable name in src/widgets.tsx. The compiler checks lab references and the reader passes only an approved name. Keep computation pure, bound the inputs and test endpoints, monotonicity and known values. Include a keyboard path and textual result. Do not take script, raw markup or executable values from authors. Keep themes in src/style.css and follow reduced-motion settings. Keep course-specific data out of shared views. For a breaking file format, introduce a new schema and explicit reader migration. For session format changes migrate a copy and retain the old backup.

## Check the rendered explanation

For each distinct diagram and interaction in the delivered file, compare the visible relationships, labels and units with the intended example. Operate the controls at meaningful transitions and endpoints, then leave the lesson and return. Verify that the graphic, current state and explanation agree. Check narrow and enlarged views. A bounding box can catch overflow but cannot detect an invisible edge or a slider disconnected from its output. Recheck imported content after conversion, including glossary links and formula styling. Remove inactive controls from static illustrations.

## Reader regression example

Run `python3 tests/atlas.py` to generate `dist/atlas.html` from original field geometry exercises. Run `python3 tests/atlas_browser.py` to check the rendered build. The first chapter joins a static plan, comparison table, short proof, code and scale experiment. The next uses a changing profile. Repeated station drills stress navigation. Adjust the station count or add a real teaching case when it exposes a new failure. Keep course documents and personal data out of this fixture.

Before replacing an existing reader, try the delivered file without relying on a screenshot list. Compare learning a concept, recovering a draft after a lookup and locating a weak topic under time pressure. Assess visual hierarchy separately. Verify that a diagram communicates the right relationships as its controls move. A working slider alone proves very little.

Use `useLabNumber('field', initialValue)` for a numeric control or selected step that should survive an in-session detour. Give each field in a component a distinct name. The reader scopes these values to a lesson and block. A reload starts a fresh experiment. Draft answers and notes use the separate progress store.

## Shared reader conventions

Reuse the reader’s typography, layout, navigation, controls, feedback and progress behavior across subjects unless a user asks for a different design. Extend the existing visual language for subject-specific tools. Adapt the explanation, lesson boundaries, examples, exercise mix and route to what the student needs.

Match the space and actions to the work. Try a quick check between paragraphs, long choices on a phone, a calculation and a proof. Compare the interruption to reading, target size, changes in layout after feedback and the return to an unfinished answer. Keep reasoning and useful working space even when compacting the controls.

## Static diagrams

Use a diagram when a student needs to inspect a graph or compare a sketch with an answer. A standalone `::diagram example` block works in lessons, prompts and hidden solutions. The manifest entry under `diagrams` has a 320-unit coordinate width, a positive integer height, a text equivalent in `alt`, `paths` as pairs of SVG path data and palette name, and `labels` as centred x, y, text triples. Use ink, accent, edge, wash, shade, gold, point, open or dash. Supply no markup or scripts. Distinguish regions by labels or geometry too. Review at narrow width with actual answer disclosures open. In a question, keep solution cues out of the diagram and its text equivalent.
