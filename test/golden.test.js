'use strict';
// Golden tests: the port output must equal the output of the original tool.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run } = require('../src/cli');
const { GOLDEN } = require('./helpers');

const FORMATS = { txt: 'text', json: 'json', csv: 'csv', md: 'md' };
const CASES = {
  clean: 'input',
  defects: 'input',
  'defects-json': 'input/rf.json',
  'edge-csv': 'input',
  'edge-json': 'input/rf.json',
};

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

for (const [name, input] of Object.entries(CASES)) {
  const dir = path.join(GOLDEN, name);
  const target = path.join(dir, input);
  const exits = JSON.parse(read(path.join(dir, 'expected', 'exit.json')));

  test(`golden case ${name}: all 12 outputs and exit codes`, () => {
    for (const command of ['lint', 'trace', 'summary']) {
      for (const [ext, format] of Object.entries(FORMATS)) {
        const result = run(['--format', format, command, target]);
        const expected = read(path.join(dir, 'expected', `${command}.${ext}`));
        assert.equal(result.stdout, expected, `${command}.${ext}`);
        assert.equal(result.code, exits[`${command}.${ext}`], `exit of ${command}.${ext}`);
      }
    }
  });

  test(`golden case ${name}: format option after the command gives the same output`, () => {
    const a = run(['lint', target, '--format', 'json']);
    const b = run(['--format', 'json', 'lint', target]);
    assert.equal(a.stdout, b.stdout);
    assert.equal(a.stdout, read(path.join(dir, 'expected', 'lint.json')));
  });
}

test('golden demo output equals the original demo', () => {
  const result = run(['demo']);
  assert.equal(result.code, 0);
  assert.equal(result.stdout, read(path.join(GOLDEN, 'demo.txt')));
});

test('golden cases cover a clean file, planted defects, and edge input', () => {
  assert.equal(JSON.parse(read(path.join(GOLDEN, 'clean/expected/exit.json')))['lint.txt'], 0);
  assert.equal(JSON.parse(read(path.join(GOLDEN, 'defects/expected/exit.json')))['lint.txt'], 1);
  assert.ok(Object.keys(CASES).length >= 3);
});
