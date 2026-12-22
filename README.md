# Tissue Clearing Bench

Tissue Clearing Bench is an interactive teaching simulator for tissue clearing and light-sheet imaging. Students pick a tissue, prepare solutions from individual chemicals, build a clearing protocol step by step and see how the tissue responds. When the protocol is evaluated, it is compared with published methods (iDISCO+, uDISCO, vDISCO, CUBIC, CLARITY/PACT, SHANEL and others), checked against lab safety rules, and a simulated light-sheet image is drawn.

This program is for teaching. It uses a simplified physical and chemical model and cannot reproduce a real experiment one to one: transparency and signal values and the light-sheet image are model outputs, not predictions for real samples.

## Use

- Online: https://tissueclearingbench.com
- Offline: download `index.html` and open it in a web browser. No installation is needed.
- User manual: https://tissueclearingbench.com/manual.html (also `manual.html` in this repository, and the **Manual** button in the program's top bar)

## Source code and tests

`index.html` is built from the source modules in `src/`:

- `page_en.html`: page layout, styles and dialogs
- `engine_en.js`: simulation engine (samples, reagents, methods, antibody targets, evaluation)
- `mix.js`: chemicals, stock solutions and recipe recognition
- `ui_en.js`: user interface

To rebuild `index.html`, run `sh src/build.sh`.

The tests in `tests/` need Node.js and are run with `node tests/<file>.js`:

- `reference_runs.js`: runs the reference protocol of every runnable method on every allowed sample and imaging goal
- `alignment.js`: checks that every reference protocol is identified as its own method
- `literature_benchmarks.js`: 30 checks against published values and physical data
- `recipes.js`: checks that every recipe is recognized when made from its components
- `safety_and_flowchart.js`: fume-hood and boiling rules, and agreement between the flowchart and the suitability ratings
- `species.js`: rat samples, albino eyes, scaling of step times and host-species errors

`docs/Table_S1_methods.xlsx` lists the methods in the program with their sources.

## How to cite

Atalar K. Tissue Clearing Bench. Zenodo. https://doi.org/10.5281/zenodo.25208475 (all versions; version 1.0: https://doi.org/10.5281/zenodo.25208476)

## Contact

- E-mail: contact@tissueclearingbench.com
- Bug reports and suggestions: https://github.com/krmtlr/tissue-clearing-bench/issues

## License

Copyright (c) 2026 Atalar K.

Tissue Clearing Bench is licensed under the Creative Commons Attribution-NonCommercial 4.0 International License (CC BY-NC 4.0). You may use, share and adapt it for non-commercial teaching and research if you give appropriate credit. Commercial use requires the author's written permission. See `LICENSE.md`.
