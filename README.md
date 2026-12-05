# risk-file-linter-js

[![ci](https://github.com/andrew-myers-collab/risk-file-linter-js/actions/workflows/ci.yml/badge.svg)](https://github.com/andrew-myers-collab/risk-file-linter-js/actions/workflows/ci.yml)

JavaScript port of `risk-file-linter` (Python). A risk management file is a chain: hazard, risk control,
requirement, verification test. The chain breaks quietly: a control has no requirement, a requirement has no
test, a failed test sits behind a control that looks verified, or a residual risk is higher than the initial
risk. This tool reads the file as four CSV tables or one JSON file, rebuilds the trace, and reports gaps,
orphans, unverified controls, and risk evaluation errors against your own risk policy. It gives the same rules,
rule IDs, messages, and exit codes as the original, so you can compare the two implementations.

## Quick start
Node 20 or later (tested on 22), no dependencies, no install step.

```
node bin/cli.js demo                                    # lint the synthetic sample
node bin/cli.js lint samples/demo-warmer                # exit 1: the sample has planted errors
node bin/cli.js trace samples/demo-warmer --format md   # trace matrix as Markdown
node bin/cli.js summary samples/demo-warmer.json        # same file in JSON form
node bin/cli.js sample-data --out my-copy               # copy the sample files
node --test                                             # run the tests
```

Global options: `--format text|json|csv|md` (default `text`) and `--policy FILE` (default `policy.json` in the
input folder, or next to the JSON input file). They work before or after the command.

Exit codes: `0` no ERROR, `1` one or more ERROR, `2` usage error, missing file or column, or bad policy.
The `demo` command always exits 0.

## Sample output (real)
`node bin/cli.js demo`:

```
Risk file: 12 hazards, 14 controls, 18 requirements, 20 tests
hazards:HAZ-003: RFL010 ERROR initial risk U (S4 P3) and no risk control
hazards:HAZ-006: RFL031 ERROR residual risk U (S4 P3) and no benefit-risk reference
hazards:HAZ-007: RFL033 ERROR residual probability 2 is higher than initial probability 1
hazards:HAZ-008: RFL034 WARN severity goes down from 4 to 3 with information-only controls
hazards:HAZ-008: RFL035 WARN initial risk U and all controls are 'information'; design and protective options come first
hazards:HAZ-009: RFL002 ERROR control_ids references missing control RC-099
controls:RC-004: RFL020 ERROR verification failed: TST-004
controls:RC-005: RFL021 WARN verification open: not_run TST-005; no tests for REQ-011
controls:RC-007: RFL011 WARN control is linked from no hazard (orphan)
controls:RC-008: RFL012 ERROR control has no requirement_ids
requirements:REQ-011: RFL013 ERROR linked requirement has no test_ids
requirements:REQ-018: RFL015 INFO requirement is linked from no control (listed for review)
tests:TST-012: RFL023 WARN test is pass but date is empty
tests:TST-019: RFL014 WARN test is referenced by no requirement (orphan)
7 ERROR, 6 WARN, 1 INFO

Regions    A   R   U
initial    3   5   4
residual   7   3   1

Controls by option
design         7
protective     4
information    3

Trace (first 8 of 21 rows)
hazard_id  initial_region  control_id  option       control_state  req_id   test_id  result   residual_region
HAZ-001    R               RC-001      design       verified       REQ-001  TST-001  pass     A
HAZ-001    R               RC-002      information  verified       REQ-002  TST-002  pass     A
HAZ-002    R               RC-003      design       verified       REQ-003  TST-003  pass     A
HAZ-002    R               RC-003      design       verified       REQ-008  TST-008  pass     A
HAZ-003    U
HAZ-004    R               RC-004      protective   failed         REQ-004  TST-004  fail     A
HAZ-005    A               RC-006      design       verified       REQ-006  TST-006  pass     A
HAZ-006    U               RC-005      design       open           REQ-005  TST-005  not_run  U
```

## File format
Same as the original. A folder with four CSV files (`hazards.csv`, `controls.csv`, `requirements.csv`,
`tests.csv`; UTF-8, a BOM is allowed, LF or CRLF line ends), or one JSON file
`{"hazards":[...],"controls":[...],"requirements":[...],"tests":[...]}`. A list cell uses `;` as the separator.
An unknown or missing column stops the run with exit 2. See `samples/` for both forms.

The policy file (`policy.json`) holds `severity_levels`, `probability_levels`, and `matrix`. `matrix[s-1][p-1]`
is the region for severity `s` and probability `p`: `A` acceptable, `R` review, `U` not acceptable. The sample
matrix is example data only. It is not an official or recommended matrix.

## Rules
RFL001 to RFL004 (file structure), RFL010 to RFL015 (trace gaps and orphans), RFL020 to RFL023 (verification),
RFL030 to RFL036 (residual risk). Each rule keeps the ID, condition, severity, and message text of the original.
Findings sort by table (hazards, controls, requirements, tests), then ID, then rule.
The control state is `verified` (every linked requirement has a test and every test passes), `failed` (any
test fails), or `open` (all other cases).

## Design notes
- No dependencies. `src/model.js` loads CSV or JSON into one model, `src/policy.js` validates the policy,
  `src/rules.js` holds the rules, the control state, the trace, and the summary, `src/report.js` renders the
  four formats, `src/csv.js` is a small CSV reader and writer, `src/cli.js` parses the arguments.
- `run(argv)` in `src/cli.js` returns the exit code and the output text, so tests call it without a process.
- Rules are plain functions that add findings to one list. A `Map` index keeps the first row of a repeated ID.
- JSON output is escaped to ASCII and indented by 2 spaces, as in the original, so the bytes match.
- The tests compare the port with the output of the original in `golden/` (5 cases, 12 outputs each, plus the demo).

## Differences from the original
- Language and runtime: JavaScript on Node 20 or later instead of Python 3.10 or later.
- The argument parser is hand-written. It accepts `--option value` and `--option=value`. It does not accept
  shortened option names (for example `--for`), and its error text differs from the Python `argparse` text.
  Exit code 2 is the same.
- JSON numbers such as `3.0` become the text `3`, not `3.0`. The original keeps `3.0`, which gives RFL004.
  A policy level such as `5.0` is accepted here and rejected by the original.
- A digit check uses ASCII digits only. The original also accepts other Unicode digits.
- Messages for a JSON syntax error come from the JavaScript parser, so the text differs. Exit code is the same.
- Left out: the original unit tests, and the packaging as a Python module (`python -m rfl`).
  No rule of the original is left out.

## Limits
- The policy is yours; the standard sets no matrix. The sample matrix is example data only.
- No conformity claim: the tool checks the structure and trace of the file, not the quality of the analysis.
- Severity and probability are integer levels. Free-text or range values are reported as RFL004.
- Not checked: the acceptability criteria (the policy holds them), the overall residual risk evaluation, the
  risk management report, production and post-production information, and FMEA scoring. The tool never
  computes an RPN or a severity x probability product. Spreadsheet files (.xlsx) are not read; export to CSV.

## References
- ISO 14971:2019, Medical devices - Application of risk management to medical devices, 3rd edition
  (December 2019). Clause topics used: 4.2, 5, 6, 7.1, 7.2, 7.3, 7.4, 7.6. The tool does not quote or
  interpret the standard.
- ISO/TR 24971:2020: background for the example matrix only.
- 21 CFR Part 820 (QMSR, effective 2 Feb 2026) incorporates ISO 13485:2016 (clause 7.1 risk management).
  Background only.

All data is synthetic. The "DEMO hand warmer" is fictional; IDs such as `HAZ-001` and `VR-DEMO-001` are invented.

## License
MIT. See [LICENSE](LICENSE).
