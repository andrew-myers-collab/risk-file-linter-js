| table | id | rule | severity | message |
|---|---|---|---|---|
| hazards | HAZ-1 | RFL001 | ERROR | ID appears 2 times in hazards |
| hazards | HAZ-1 | RFL002 | ERROR | control_ids references missing control RC-X |
| hazards | HAZ-1 | RFL002 | ERROR | control_ids references missing control rc-1 |
| hazards | HAZ-1 | RFL031 | ERROR | residual risk U (S4 P3) and no benefit-risk reference |
| hazards | HAZ-3 | RFL004 | ERROR | probability '9' is not an integer 1..5 |
| hazards | HAZ-3 | RFL004 | ERROR | residual_probability 'x' is not an integer 1..5 |
| hazards | HAZ-3 | RFL004 | ERROR | residual_severity '0' is not an integer 1..5 |
| hazards | HAZ-3 | RFL004 | ERROR | severity 'high' is not an integer 1..5 |
| hazards | HAZ-4 | RFL033 | ERROR | residual severity 3 is higher than initial severity 2 |
| hazards | HAZ-5 | RFL034 | WARN | severity goes down from 4 to 3 with information-only controls |
| hazards | HAZ-5 | RFL035 | WARN | initial risk U and all controls are 'information'; design and protective options come first |
| hazards | row 3 | RFL003 | ERROR | required cell 'hazard_id' is empty |
| controls | RC-1 | RFL002 | ERROR | requirement_ids references missing requirement REQ-9 |
| controls | RC-1 | RFL020 | ERROR | verification failed: TST-2 |
| controls | RC-1 | RFL022 | ERROR | control is not implemented but a hazard that uses it has residual values |
| controls | RC-2 | RFL001 | ERROR | ID appears 2 times in controls |
| controls | RC-2 | RFL004 | ERROR | implemented 'maybe' is not one of Y\|N |
| controls | RC-2 | RFL004 | ERROR | option 'warning' is not one of design\|protective\|information |
| controls | RC-2 | RFL012 | ERROR | control has no requirement_ids |
| controls | RC-2 | RFL021 | WARN | verification open: no tests for REQ-2 |
| requirements | REQ-2 | RFL013 | ERROR | linked requirement has no test_ids |
| requirements | REQ-3 | RFL015 | INFO | requirement is linked from no control (listed for review) |
| tests | TST-1 | RFL023 | WARN | test is pass but date and report_ref is empty |
| tests | TST-4 | RFL004 | ERROR | result 'passed' is not one of pass\|fail\|not_run |
| tests | TST-4 | RFL014 | WARN | test is referenced by no requirement (orphan) |
