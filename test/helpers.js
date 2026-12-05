'use strict';
// Shared test data: a small clean risk file and the example policy.

const path = require('node:path');
const { fromObject } = require('../src/model');
const { parsePolicy } = require('../src/policy');
const { lint } = require('../src/rules');

const ROOT = path.resolve(__dirname, '..');
const GOLDEN = path.join(ROOT, 'golden');

const POLICY = parsePolicy({
  severity_levels: 5,
  probability_levels: 5,
  matrix: ['AAARR', 'AARRU', 'ARRUU', 'RRUUU', 'RUUUU'],
});

const CLEAN = {
  hazards: [{
    hazard_id: 'HAZ-1', hazard: 'Heat', hazardous_situation: 'Long contact', harm: 'Burn',
    severity: '3', probability: '3', control_ids: ['RC-1'],
    residual_severity: '3', residual_probability: '1', benefit_risk_ref: '',
  }],
  controls: [{
    control_id: 'RC-1', description: 'Thermostat', option: 'design',
    requirement_ids: ['REQ-1'], implemented: 'Y',
  }],
  requirements: [{ req_id: 'REQ-1', text: 'Max 44 C', test_ids: ['TST-1'] }],
  tests: [{
    test_id: 'TST-1', title: 'Heat test', result: 'pass', date: '2026-01-01', report_ref: 'VR-1',
  }],
};

// Return a fresh copy of the clean file.
const data = () => structuredClone(CLEAN);

// Lint an object and return the list of "table:id:rule" strings.
const hits = (d, policy = POLICY) => lint(fromObject(d), policy).map((f) => `${f.table}:${f.id}:${f.rule}`);

// Lint an object and return the set of rule IDs.
const rulesOf = (d, policy = POLICY) => new Set(lint(fromObject(d), policy).map((f) => f.rule));

module.exports = { ROOT, GOLDEN, POLICY, data, hits, rulesOf };
