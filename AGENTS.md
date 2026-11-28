# Instructions for Engineering Academy contributors

Read PROJECT_GUIDE.md, TEACHING_STANDARD.md, assets/catalog.js, templates/lecture.html, the reference lesson at power-systems/lecture-01.html and the relevant existing lessons and tests before editing. Use the latest repository and any supplied course material to verify scope. Keep URLs, catalogue IDs, completion keys and working interactions stable. Add new lessons to the catalogue with unique IDs and use relative URLs compatible with GitHub Pages. Work on one lesson at a time unless the user requests a wider migration.

Follow the teaching standard for intuition, mathematical reasoning, guided experimentation, misconception feedback, independent practice and progressive solutions. Reuse the shared V2 modules. Verify numerical answers, units, model limits and any claims about university assessment format. Write original explanations and cite verified slide references. Exclude source PDFs, private information and substantial copied slide text from this public repository.

## Mathematics and verification

- Load assets/math.js on every lecture. Use MathJax LaTeX with `\(...\)` inline and `\[...\]` in displayed `.equation` or `.matrix` blocks, including worked solutions and formula sheets. Use `\frac`, `\sqrt`, `\int`, `\sum`, subscripts, superscripts, `aligned` and `bmatrix` as appropriate. Escape HTML ampersands and comparison characters. Keep TeX delimiters outside `code` elements.
- Run the mathematical regressions and real browser tests. Verify MathJax startup, each equation block, dynamic typesetting, solutions, no errors or raw delimiters, mobile overflow, keyboard interaction, dark mode and legacy progress. Record any unavailable checks explicitly.
- Compare the rendered lesson with the reference, reread these instructions before completion and report what was committed, what was tested and any remaining limitations.
