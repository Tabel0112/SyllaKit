# SyllaKit

[![License: MIT](https://img.shields.io/badge/License-MIT-11685b.svg)](LICENSE)

[简体中文](README.zh-CN.md) · [Example course](examples/map) · [Authoring guide](docs/authoring.md) · [AI workflow](skills/study-guide/SKILL.md)

**Turn Markdown lessons and a YAML course outline into one interactive HTML study guide.** Send the file to a student and they can open it offline, look up a term without leaving the page, try a problem, and come back later for a timed check. No account, server, or app install required to read it.

![Reading maps in SyllaKit, with lesson navigation, inline definitions and a worked example](docs/reading.png)

## Try it with a map

If you already have a finished guide, open the HTML file in a browser. To **build** the two-lesson example, use Node.js 22.13+ and npm.

```sh
git clone https://github.com/Tabel0112/SyllaKit.git
cd SyllaKit
npm ci
npm run build
```

Open **`dist/map.html`**. Try this in *How far is the walk?*

1. Select **ratio** to see its definition. Press Escape to return to the same sentence.
2. A 3 cm path represents 60 m at 1∶2000. Predict the distance at 1∶4000, then move the slider to check.
3. Try **Solo** with the calculation reversed. Open the worked solution when you're ready, or mark the question **Revisit**.
4. Try **Timed check**. After marking a missed question, return to the lesson and open **Review**. Use **Review the method** to revisit the example, then **Back to retry** to continue your draft.

<details>
<summary>Preview practice and the interactive scale exercise</summary>

![A slider changes the scale while the paper length stays fixed. At 1 to 2000 the bar reads 60 metres.](docs/scale.png)

![One answer checked and one hint open, with the worked solutions still hidden](docs/practice.png)

</details>

## Build your own guide

Copy [examples/map](examples/map) to `.local/my-course/`. Give it a unique course ID in [course.yml](examples/map/course.yml) so its progress stays separate. Edit the [lesson text and questions](examples/map/scale.md), then build from the repository root.

```sh
npm run build -- .local/my-course outputs/my-guide.html
```

The outline connects **what was assessed** to **where it's taught and practised**. For example, the map exercise asks the learner to work backwards from a real distance. This row links that skill to a lesson and a specific question.

```yaml
- {source: field, part: 1b, skill: Reverse a scale, lesson: scale, practice: return}
```

The build checks the links against the parts you list. It can't spot a missing source or judge whether an explanation teaches the reasoning. Check the guide against your materials and solve the questions independently.

- [Authoring format](docs/authoring.md) covers chapters, math, glossary links, question types, feedback and revisions.
- [Choosing a component](docs/components.md) explains when a diagram, interactive exercise or simple comparison helps.

### Working with an AI assistant

Open this folder in a file-capable assistant and add the materials you can use. [AGENTS.md](AGENTS.md) points Codex to the bundled [study-guide skill](skills/study-guide/SKILL.md) and [authoring guide](docs/authoring.md). [CLAUDE.md](CLAUDE.md) imports the same instructions. No global skill install is needed. If your assistant skips project instructions, ask it to read those two guides first.

> Use the notes and practice paper in materials to build a beginner's guide. I have 90 minutes today. Show me where to start, how to choose a method and how to handle a changed condition. Check the worked answers against the paper's requirements. Save source files in `.local/my-course/` and the offline guide in `outputs/my-guide.html`. Flag anything you couldn't verify.

The build runs locally without a model or API key. It expects authored lessons and a course outline. It doesn't read PDFs or sign in to a course platform.

### Independent review

For full guides and major revisions, the [review workflow](skills/study-guide/references/multi-agent.md) calls for an independent reviewer to check sources, solve each problem and verify marking requirements. Where possible, a separate reader studies a key path and freezes notes before seeing a variation. The reviewer checks that the lesson supports each decision. This simulation cannot establish how real students will perform.

Delegation and private testing depend on the assistant's permissions and tools. A fresh chat can still share files and logs. Check the delivery report for self-review, independent checks and gaps.

Use the [review commands](docs/authoring.md#verify-review-evidence) to track evidence against an exact HTML build, find unresolved reviews and compare versions. Keep these records private.

## Sharing and progress

- Share the HTML only after checking its contents. **Answers and source references are embedded**, including anything hidden behind a disclosure. Use the timer for self-study.
- Notes and progress stay in the browser when storage is available. Export a private progress backup before moving the file or switching devices.
- Keep private materials in `.local/` and generated guides in `outputs/`. Both are ignored by Git.

## Development

After `npm ci`, run `npm run check`, `npm test` and `npm run build`. The [compiler](scripts/compile.ts) validates course data. The [build script](scripts/build.ts) bundles the [React reader](src/Reader.tsx), course, styles and math fonts into the HTML.

For offline browser tests, install Google Chrome and the Python `playwright` package, then run these commands after building the example.

```sh
npm run browser
python3 tests/navigation.py
python3 tests/reading.py
python3 tests/formulas.py
python3 tests/recovery.py
```

## License

The framework, study-guide skill and original map example are available under the [MIT License](LICENSE). You can use, modify and distribute them, including commercially. Keep the copyright and license notice with copies or substantial portions.

Each HTML build includes the SyllaKit reader's MIT notice and third-party notices. Leave them in the file when sharing it. Your own lessons keep their own terms. Check that you have permission to share any course materials you include.
