| table | id | rule | severity | message |
|---|---|---|---|---|
| hazards | HAZ-003 | RFL010 | ERROR | initial risk U (S4 P3) and no risk control |
| hazards | HAZ-006 | RFL031 | ERROR | residual risk U (S4 P3) and no benefit-risk reference |
| hazards | HAZ-007 | RFL033 | ERROR | residual probability 2 is higher than initial probability 1 |
| hazards | HAZ-008 | RFL034 | WARN | severity goes down from 4 to 3 with information-only controls |
| hazards | HAZ-008 | RFL035 | WARN | initial risk U and all controls are 'information'; design and protective options come first |
| hazards | HAZ-009 | RFL002 | ERROR | control_ids references missing control RC-099 |
| controls | RC-004 | RFL020 | ERROR | verification failed: TST-004 |
| controls | RC-005 | RFL021 | WARN | verification open: not_run TST-005; no tests for REQ-011 |
| controls | RC-007 | RFL011 | WARN | control is linked from no hazard (orphan) |
| controls | RC-008 | RFL012 | ERROR | control has no requirement_ids |
| requirements | REQ-011 | RFL013 | ERROR | linked requirement has no test_ids |
| requirements | REQ-018 | RFL015 | INFO | requirement is linked from no control (listed for review) |
| tests | TST-012 | RFL023 | WARN | test is pass but date is empty |
| tests | TST-019 | RFL014 | WARN | test is referenced by no requirement (orphan) |
