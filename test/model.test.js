'use strict';
// Loading, policy, trace, summary, and output helpers.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fromObject, loadPath } = require('../src/model');
const { parsePolicy, loadPolicy } = require('../src/policy');
const { UsageError } = require('../src/errors');
const { parseCsv, writeCsv } = require('../src/csv');
const rules = require('../src/rules');
const report = require('../src/report');
const { data, POLICY } = require('./helpers');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rfl-'));

test('CSV reader handles quotes, embedded newline, CRLF, and blank lines', () => {
  assert.deepEqual(parseCsv('a,"b,1","c ""q"""\r\n\r\nx,"y\nz",\n'), [
    ['a', 'b,1', 'c "q"'], [], ['x', 'y\nz', ''],
  ]);
});

test('CSV writer quotes only when needed', () => {
  assert.equal(writeCsv(['a', 'b'], [{ a: 'x,y', b: 'say "hi"' }, { a: '1', b: '' }]), 'a,b\n"x,y","say ""hi"""\n1,');
});

test('list cells split on ; and trim spaces', () => {
  const d = data();
  d.hazards[0].control_ids = 'RC-1 ; RC-2;;';
  assert.deepEqual(fromObject(d).hazards[0].control_ids, ['RC-1', 'RC-2']);
});

test('JSON booleans become Y/N and null becomes empty', () => {
  const d = data();
  d.controls[0].implemented = true;
  d.hazards[0].benefit_risk_ref = null;
  const m = fromObject(d);
  assert.equal(m.controls[0].implemented, 'Y');
  assert.equal(m.hazards[0].benefit_risk_ref, '');
});

test('JSON numbers become strings', () => {
  const d = data();
  d.hazards[0].severity = 3;
  assert.equal(fromObject(d).hazards[0].severity, '3');
});

test('unknown column in JSON gives UsageError', () => {
  const d = data();
  d.tests[0].extra = 'x';
  assert.throws(() => fromObject(d), UsageError);
});

test('missing column in JSON gives UsageError', () => {
  const d = data();
  delete d.tests[0].title;
  assert.throws(() => fromObject(d), /missing column\(s\): title/);
});

test('missing table in JSON gives UsageError', () => {
  const d = data();
  delete d.tests;
  assert.throws(() => fromObject(d), /'tests' must be a list/);
});

test('folder without CSV files gives "missing file"', () => {
  assert.throws(() => loadPath(tmp()), /missing file/);
});

test('empty CSV file gives "file is empty"', () => {
  const dir = tmp();
  for (const t of ['hazards', 'controls', 'requirements', 'tests']) fs.writeFileSync(path.join(dir, `${t}.csv`), '');
  assert.throws(() => loadPath(dir), /file is empty/);
});

test('CSV row with more cells than the header gives UsageError', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'hazards.csv'), 'a\n1,2\n');
  assert.throws(() => loadPath(dir), UsageError);
});

test('policy: wrong row count, wrong row length, and bad letter give UsageError', () => {
  const base = { severity_levels: 2, probability_levels: 2, matrix: ['AA', 'AR'] };
  assert.ok(parsePolicy(base));
  assert.throws(() => parsePolicy({ ...base, matrix: ['AA'] }), /matrix has 1 rows/);
  assert.throws(() => parsePolicy({ ...base, matrix: ['AA', 'A'] }), /matrix row 2 has 1 cells/);
  assert.throws(() => parsePolicy({ ...base, matrix: ['AA', 'AX'] }), /letter\(s\) X/);
  assert.throws(() => parsePolicy({ ...base, severity_levels: true }), /severity_levels/);
  assert.throws(() => parsePolicy({ ...base, severity_levels: 0 }), UsageError);
  assert.throws(() => parsePolicy([]), /top level/);
});

test('policy: missing file gives UsageError', () => {
  assert.throws(() => loadPolicy(path.join(tmp(), 'none.json')), /policy file not found/);
});

test('policy: region lookup is matrix[s-1][p-1]', () => {
  assert.equal(POLICY.region(1, 1), 'A');
  assert.equal(POLICY.region(4, 3), 'U');
  assert.equal(POLICY.region(2, 4), 'R');
});

test('parseLevel accepts only integers in range', () => {
  for (const bad of ['', '0', '6', '-1', '1.5', 'x']) assert.equal(rules.parseLevel(bad, 5), null, bad);
  assert.equal(rules.parseLevel('5', 5), 5);
});

test('control state: verified, failed, open', () => {
  const m = fromObject(data());
  const c = m.controls[0];
  assert.equal(rules.controlState(m, POLICY, c).state, 'verified');
  m.tests[0].result = 'fail';
  assert.deepEqual(rules.controlState(m, POLICY, c).failed, ['TST-1']);
  m.tests[0].result = 'not_run';
  const s = rules.controlState(m, POLICY, c);
  assert.equal(s.state, 'open');
  assert.deepEqual(s.notRun, ['TST-1']);
});

test('trace: blank rows for gaps and "missing" for bad references', () => {
  const d = data();
  d.hazards.push({ ...d.hazards[0], hazard_id: 'HAZ-0', control_ids: [] });
  d.hazards[0].control_ids.push('RC-9');
  const rows = rules.trace(fromObject(d), POLICY);
  assert.equal(rows[0].hazard_id, 'HAZ-0');
  assert.equal(rows[0].control_id, '');
  assert.ok(rows.some((r) => r.control_id === 'RC-9' && r.control_state === 'missing'));
  assert.deepEqual(Object.keys(rows[0]), rules.TRACE_COLUMNS);
});

test('summary counts regions and options', () => {
  const s = rules.summary(fromObject(data()), POLICY);
  assert.deepEqual(s, {
    initial: { A: 0, R: 1, U: 0 }, residual: { A: 1, R: 0, U: 0 },
    options: { design: 1, protective: 0, information: 0 },
  });
});

test('JSON output escapes non-ASCII like the original', () => {
  assert.equal(report.toJson({ a: 'café' }), '{\n  "a": "caf\\u00e9"\n}');
});

test('Markdown output escapes the pipe character', () => {
  assert.ok(report.table(['a'], [{ a: 'x|y' }], 'md').includes('x\\|y'));
});
