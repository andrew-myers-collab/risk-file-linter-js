# Golden files

Each case folder holds `input/` (synthetic risk file and policy) and `expected/` (the output of the original
`risk-file-linter` Python tool, saved with `--format text|json|csv|md` for `lint`, `trace`, and `summary`,
plus `exit.json` with the exit code of each run). `demo.txt` is the output of the original `demo` command.

| Case | What it covers |
|---|---|
| `clean` | CSV folder with no finding (exit 0) |
| `defects` | The demo sample with planted defects, CSV form (exit 1) |
| `defects-json` | The same sample in JSON form (exit 1) |
| `edge-csv` | UTF-8 BOM, CRLF, quoted cells, a blank line, repeated IDs, an empty ID, bad references and values |
| `edge-json` | Booleans, nulls, numbers, list cells as text, non-ASCII text |

`edge-csv/input` is marked binary in `.gitattributes` so that the BOM and CRLF line ends stay as written.
The tests read the expected files in text mode and normalize CRLF to LF.
