'use strict';
// Exit codes and options of the command line.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { run } = require('../src/cli');
const { ROOT, GOLDEN, data } = require('./helpers');

const SAMPLE = path.join(ROOT, 'samples', 'demo-warmer');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rfl-'));

test('exit 0 for a clean file', () => {
  const r = run(['lint', path.join(GOLDEN, 'clean', 'input')]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /0 ERROR, 0 WARN, 0 INFO/);
});

test('exit 0 for a clean JSON file next to its policy', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'rf.json'), JSON.stringify(data()));
  fs.copyFileSync(path.join(SAMPLE, 'policy.json'), path.join(dir, 'policy.json'));
  assert.equal(run(['lint', path.join(dir, 'rf.json')]).code, 0);
});

test('exit 1 when the sample has errors, text and JSON', () => {
  assert.equal(run(['lint', SAMPLE]).code, 1);
  const r = run(['--format', 'json', 'lint', SAMPLE]);
  assert.equal(r.code, 1);
  assert.equal(JSON.parse(r.stdout).summary.ERROR, 7);
});

test('exit 1 only for ERROR: warnings alone give exit 0', () => {
  const dir = tmp();
  const d = data();
  d.tests[0].date = '';
  fs.writeFileSync(path.join(dir, 'rf.json'), JSON.stringify(d));
  fs.copyFileSync(path.join(SAMPLE, 'policy.json'), path.join(dir, 'policy.json'));
  const r = run(['lint', path.join(dir, 'rf.json')]);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /0 ERROR, 1 WARN/);
});

test('exit 2: path not found', () => {
  const r = run(['lint', path.join(SAMPLE, 'no-such-folder')]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /not found/);
});

test('exit 2: folder without CSV files', () => {
  const r = run(['trace', tmp()]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /missing file/);
});

test('exit 2: empty JSON file', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'rf.json'), '');
  fs.copyFileSync(path.join(SAMPLE, 'policy.json'), path.join(dir, 'policy.json'));
  assert.equal(run(['lint', path.join(dir, 'rf.json')]).code, 2);
});

test('exit 2: bad value in the policy', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'p.json'), '{"severity_levels":5,"probability_levels":5,"matrix":["X"]}');
  const r = run(['--policy', path.join(dir, 'p.json'), 'lint', SAMPLE]);
  assert.equal(r.code, 2);
  assert.match(r.stderr, /policy/);
});

test('exit 2: missing policy file', () => {
  const dir = tmp();
  fs.copyFileSync(path.join(SAMPLE, 'hazards.csv'), path.join(dir, 'hazards.csv'));
  assert.equal(run(['lint', dir]).code, 2);
});

test('exit 2: wrong option, wrong format, wrong command, missing path', () => {
  assert.equal(run(['lint', SAMPLE, '--bogus']).code, 2);
  assert.equal(run(['--format', 'xml', 'lint', SAMPLE]).code, 2);
  assert.equal(run(['frobnicate']).code, 2);
  assert.equal(run(['lint']).code, 2);
  assert.equal(run([]).code, 2);
  assert.equal(run(['sample-data']).code, 2);
});

test('--policy overrides the default policy file', () => {
  const dir = tmp();
  const strict = { severity_levels: 5, probability_levels: 5, matrix: ['UUUUU', 'UUUUU', 'UUUUU', 'UUUUU', 'UUUUU'] };
  fs.writeFileSync(path.join(dir, 'p.json'), JSON.stringify(strict));
  const a = run(['--format', 'json', 'summary', SAMPLE]);
  const b = run(['--format', 'json', 'summary', SAMPLE, '--policy', path.join(dir, 'p.json')]);
  assert.notEqual(a.stdout, b.stdout);
  assert.equal(JSON.parse(b.stdout).initial.U, 12);
});

test('--format=json form is accepted', () => {
  assert.equal(JSON.parse(run(['summary', SAMPLE, '--format=json']).stdout).options.design, 7);
});

test('sample-data copies the sample files', () => {
  const out = path.join(tmp(), 'copy');
  const r = run(['sample-data', '--out', out]);
  assert.equal(r.code, 0);
  assert.ok(fs.existsSync(path.join(out, 'demo-warmer', 'hazards.csv')));
  assert.ok(fs.existsSync(path.join(out, 'demo-warmer.json')));
  assert.equal(run(['lint', path.join(out, 'demo-warmer')]).code, 1);
});

test('the CSV form and the JSON form of the sample give the same findings', () => {
  const a = run(['--format', 'json', 'lint', SAMPLE]).stdout;
  const b = run(['--format', 'json', 'lint', path.join(ROOT, 'samples', 'demo-warmer.json')]).stdout;
  assert.equal(a, b);
});

test('demo exits 0 and prints the summary lines', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'bin', 'cli.js'), 'demo'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^Risk file: 12 hazards, 14 controls, 18 requirements, 20 tests/);
  assert.match(r.stdout, /7 ERROR, 6 WARN, 1 INFO/);
  assert.match(r.stdout, /Trace \(first 8 of 21 rows\)/);
});

test('the binary gives exit 1 for lint of the sample and 2 for a bad path', () => {
  const bin = path.join(ROOT, 'bin', 'cli.js');
  assert.equal(spawnSync(process.execPath, [bin, 'lint', SAMPLE], { encoding: 'utf8' }).status, 1);
  assert.equal(spawnSync(process.execPath, [bin, 'lint', 'no-such-path'], { encoding: 'utf8' }).status, 2);
});
