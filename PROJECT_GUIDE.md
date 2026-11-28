# Engineering Academy

A static final-year electrical engineering study platform. See [TEACHING_STANDARD.md](TEACHING_STANDARD.md) for instructional design and [Power Systems Week 1](power-systems/lecture-01.html) for the V2 reference.

## Architecture

Plain HTML, CSS and JavaScript with no build step. Run over HTTP and use relative URLs for GitHub Pages project hosting. The catalogue lives in `assets/catalog.js`. Keep lesson URLs, IDs and the existing `ea-complete:<lesson-id>` and `ea-theme` local-storage keys. Existing radio quizzes use `assets/lesson.js` and continue working independently.

- `assets/math.js` loads MathJax. `assets/teaching.mjs` provides guided sequences and worked-step revelation. `assets/power-models.mjs` holds pure engineering calculations, and `assets/power-week1.mjs` connects the reference lab controls to them.
- `assets/assessment-core.mjs` grades single-choice, multiple-selection, numeric, real-matrix and ordering items. `assets/assessment-ui.mjs` renders practice and exams. Subject banks supply stable question and topic IDs, difficulty, marks, rationale, hints, misconception mappings and optional seeded generators.
- `assets/mastery.mjs` stores V2 assessment evidence independently of completion, under versioned keys. Data lives in the current browser and origin. The practice centre is linked from the catalogue and the reference lesson.

## Migrate one lecture at a time

1. Read the source material, the reference and existing tests. Inventory outcomes, formulas, anchors, quizzes and lab controls. Retain existing navigation, catalogue keys and learning material.
2. Rewrite the conceptual path around engineering decisions. Add prerequisite disclosures and connect to specific glossary entries and later lessons. Use rendered MathJax throughout and keep known source references.
3. Reuse the guided-sequence markup for a comparison or staged experiment and mount a small subject-specific renderer around pure calculations. Supply initial content, physical assumptions, ranges, reset and text equivalents.
4. Rework at least one existing calculation as a worked sequence. Keep all steps in HTML and progressively enhance them with `data-worked-steps` inside a disclosure. Link each assessment topic to its learning section.
5. Add original recall, conceptual and application items to the subject bank. Generate seeded variations with unrounded keys, label expected inputs and support equivalent units where appropriate. Keep question IDs stable and change a question revision or bank version when old saved sessions cannot be scored consistently. Add original marked parts to an exam when enough verified material is available.
6. Check the mobile and desktop lesson in light and dark themes, including MathJax and old IDs. Verify each numerical path independently, test the full workflow and migrate the next lecture only after the reference works.

## Test locally

From the repository root, serve the site with `python3 -m http.server 8000`. Use `node --test tests/*.test.mjs` for the mathematical and grading regressions. Install Python packages `pytest` and `playwright`, then run `python -m playwright install chromium firefox webkit` and `pytest -q tests`. Set `EA_BROWSER` to `firefox` or `webkit` to repeat the suite. Browser tests require the MathJax CDN.

## Assessment evidence

The current original Power Systems mock samples Weeks 1–8 and includes extra marked Week 1 work. Universiti Malaya publishes assessment weightings for KIE4004. A question paper or marking scheme was unavailable for verifying the exam format. Exam solutions appear after final submission or expiry, and the active exam can resume in the same tab. It is a browser-based revision tool. Item banks, answer keys and timing are client-side. [KIE4004 course pro forma](https://ee.um.edu.my/kie4004)

Recovery and retention are tracked per topic. A first submission contributes one accuracy observation per item in a sitting. Any hint before that submission makes it assisted. An unaided application or exam success schedules review after one day. Further eligible successes at or after the scheduled date move to three, seven, fourteen and thirty days. Two spaced successes demonstrate mastery. Incorrect first submissions schedule a same-day review without erasing the recorded evidence. The dashboard shows difficulty, hint use and recurring diagnoses and links learners to specific revision sections.
