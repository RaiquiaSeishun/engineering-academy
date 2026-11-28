# Engineering Academy
A modular static learning site for final-year electrical engineering. Initial subject names are provisional until verified against the syllabus.

## Lesson design
Use lecturer notation and learning outcomes. Start with intuition, then precise definitions, derivations and examples. Provide meaningful interactive simulations with labelled units, assumptions, ranges and reset controls when appropriate. Separate ideal models from physical behaviour. Include progressive quizzes with explanatory feedback, exam-style practice, formula recap and common mistakes. Reference source lecture and slide numbers. Avoid unnecessary visual effects.

## Architecture
Plain HTML, CSS and JavaScript, no build step. Shared styling and theme/progress behaviour in assets/. Catalog entries in assets/catalog.js: {id, title, path}. Each lecture is independently navigable and can include its own scripts. Keep IDs globally unique. Store completion locally in the browser; this is not cross-device sync. Use accessible controls, responsive layouts, and relative links. Use the existing shared MathJax configuration in assets/math.js. All displayed derivations, matrices and formula-sheet equations must use LaTeX delimiters and match the rendered style of Power Systems Weeks 1–4. Use inline LaTeX for mathematical expressions where useful; use ordinary text only for labels, units, simple prose and simulator readouts. Test rendered equations in a browser before marking a lesson verified.

## Workflow
Read the latest repository and the supplied lecture. Implement one lesson, register it, check against lecture materials and test when possible. Commit changes without overwriting unrelated work. If tests cannot be run, report that clearly. Public hosting means no private notes or copied lecture decks.