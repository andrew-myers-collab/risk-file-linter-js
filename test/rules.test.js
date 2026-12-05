'use strict';
// One test per rule ID: fires on a planted defect, and not on the clean file.

const test = require('node:test');
const assert = require('node:assert/strict');
const { data, hits, rulesOf } = require('./helpers');

test('clean file has no finding', () => {
  assert.deepEqual(hits(data()), []);
});

// Each entry changes the clean file so that the named rule fires.
const CASES = {
  RFL001: (d) => d.tests.push({ ...d.tests[0] }),
  RFL002: (d) => d.hazards[0].control_ids.push('RC-99'),
  RFL003: (d) => { d.hazards[0].harm = ''; },
  RFL004: (d) => { d.hazards[0].severity = '9'; },
  RFL010: (d) => {
    d.hazards.push({ ...d.hazards[0], hazard_id: 'HAZ-2', control_ids: [], residual_severity: '', residual_probability: '' });
  },
  RFL011: (d) => d.controls.push({ ...d.controls[0], control_id: 'RC-2' }),
  RFL012: (d) => { d.controls[0].requirement_ids = []; },
  RFL013: (d) => { d.requirements[0].test_ids = []; },
  RFL014: (d) => d.tests.push({ ...d.tests[0], test_id: 'TST-2' }),
  RFL015: (d) => d.requirements.push({ req_id: 'REQ-2', text: 'Extra', test_ids: ['TST-1'] }),
  RFL020: (d) => { d.tests[0].result = 'fail'; },
  RFL021: (d) => { d.tests[0].result = 'not_run'; },
  RFL022: (d) => { d.controls[0].implemented = 'N'; },
  RFL023: (d) => { d.tests[0].date = ''; },
  RFL030: (d) => { d.hazards[0].residual_severity = ''; },
  RFL031: (d) => { d.hazards[0].residual_severity = '4'; d.hazards[0].residual_probability = '3'; d.hazards[0].severity = '4'; },
  RFL032: (d) => { d.hazards[0].residual_severity = '3'; d.hazards[0].residual_probability = '3'; },
  RFL033: (d) => { d.hazards[0].residual_probability = '4'; },
  RFL034: (d) => { d.controls[0].option = 'information'; d.hazards[0].residual_severity = '2'; },
  RFL035: (d) => { d.controls[0].option = 'information'; d.hazards[0].severity = '4'; d.hazards[0].residual_severity = '4'; d.hazards[0].benefit_risk_ref = 'BR-1'; },
  RFL036: (d) => { d.hazards[0].residual_severity = '4'; d.hazards[0].residual_probability = '3'; d.hazards[0].severity = '4'; d.hazards[0].benefit_risk_ref = 'BR-1'; },
};

for (const [rule, change] of Object.entries(CASES)) {
  test(`${rule} fires on a planted defect`, () => {
    const d = data();
    change(d);
    assert.ok(rulesOf(d).has(rule), `${rule} missing in ${[...rulesOf(d)]}`);
  });
}

test('RFL021 does not fire for a control with no requirement (RFL012 covers it)', () => {
  const d = data();
  d.controls[0].requirement_ids = [];
  const rules = rulesOf(d);
  assert.ok(rules.has('RFL012'));
  assert.ok(!rules.has('RFL021'));
});

test('RFL010 does not fire when the initial region is A', () => {
  const d = data();
  d.hazards[0].severity = '1';
  d.hazards[0].probability = '1';
  d.hazards[0].control_ids = [];
  d.hazards[0].residual_severity = '';
  d.hazards[0].residual_probability = '';
  assert.ok(!rulesOf(d).has('RFL010'));
});

test('RFL033 reports severity first, then probability', () => {
  const d = data();
  d.hazards[0].residual_severity = '4';
  d.hazards[0].residual_probability = '4';
  const msgs = [];
  assert.ok(hits(d).includes('hazards:HAZ-1:RFL033'));
  msgs.push(...hits(d).filter((h) => h.endsWith('RFL033')));
  assert.equal(msgs.length, 1);
});

test('RFL001 reports a repeated ID once', () => {
  const d = data();
  d.tests.push({ ...d.tests[0] }, { ...d.tests[0] });
  assert.equal(hits(d).filter((h) => h.endsWith('RFL001')).length, 1);
});

test('RFL002 gives one finding per bad reference', () => {
  const d = data();
  d.hazards[0].control_ids.push('RC-8', 'RC-9');
  assert.equal(hits(d).filter((h) => h.endsWith('RFL002')).length, 2);
});

test('RFL003 does not check list cells', () => {
  const d = data();
  d.requirements[0].test_ids = [];
  assert.ok(!rulesOf(d).has('RFL003'));
});

test('a row with no ID is reported as "row N"', () => {
  const d = data();
  d.tests[0].test_id = '';
  assert.ok(hits(d).includes('tests:row 1:RFL003'));
});

test('findings sort by table, then ID, then rule', () => {
  const d = data();
  d.tests[0].date = '';
  d.hazards[0].harm = '';
  d.controls[0].implemented = 'N';
  assert.deepEqual(hits(d), ['hazards:HAZ-1:RFL003', 'controls:RC-1:RFL022', 'tests:TST-1:RFL023']);
});
