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
| Try a method | Guided or independent exercise. Open marking when reasoning matters. | Hidden help, retry, units, unambiguous scoring and complete key. |
| Return to a gap | Search, source mapping, lesson notes and review | Do not disclose timed items in search. Check return and wrong-answer repair. |
| Test transfer | Separate timed check. Use untimed exercises while learning. | Elapsed time survives reload, marks remain distinct from redo. |

## Extension boundary

Add a trusted React view in src and register its stable name in src/widgets.tsx. The compiler checks lab references and the reader passes only an approved name. Keep computation pure, bound the inputs and test endpoints, monotonicity and known values. Include a keyboard path and textual result. Do not take script, raw markup or executable values from authors. Keep themes in src/style.css and follow reduced-motion settings. Keep course-specific data out of shared views. For a breaking file format, introduce a new schema and explicit reader migration. For session format changes migrate a copy and retain the old backup.
