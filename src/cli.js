'use strict';
// Command line: node bin/cli.js <lint|trace|summary|sample-data|demo>.

const fs = require('node:fs');
const path = require('node:path');
const { UsageError } = require('./errors');
const { loadPath, countsLine } = require('./model');
const { loadPolicy, defaultPolicyPath } = require('./policy');
const rules = require('./rules');
const report = require('./report');

const FORMATS = ['text', 'json', 'csv', 'md'];
const SAMPLES = path.resolve(__dirname, '..', 'samples');
const DEMO_TRACE_ROWS = 8;

const USAGE = `usage: rfl [--format text|json|csv|md] [--policy FILE] <command> ...
commands:
  lint PATH         check the file against all rules
  trace PATH        print one row per hazard-control-requirement-test path
  summary PATH      count hazards per region and controls per option
  sample-data --out DIR   write the synthetic sample files
  demo              lint the sample and show the summary and trace`;

// Parse argv. Global options work before or after the command.
function parseArgs(argv) {
  const opts = { format: 'text', policy: null, out: null };
  const rest = [];
  const take = (name, i) => {
    if (i + 1 >= argv.length) throw new UsageError(`argument ${name}: expected one argument`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const [name, inline] = arg.startsWith('--') && arg.includes('=') ? [arg.slice(0, arg.indexOf('=')), arg.slice(arg.indexOf('=') + 1)] : [arg, null];
    if (arg === '-h' || arg === '--help') return { help: true };
    if (name === '--format' || name === '--policy' || name === '--out') {
      const value = inline !== null ? inline : take(name, i++);
      if (name === '--format') {
        if (!FORMATS.includes(value)) {
          throw new UsageError(`argument --format: invalid choice: '${value}' (choose from ${FORMATS.join(', ')})`);
        }
        opts.format = value;
      } else if (name === '--policy') {
        opts.policy = value;
      } else {
        opts.out = value;
      }
    } else if (arg.startsWith('--')) {
      throw new UsageError(`unrecognized arguments: ${arg}`);
    } else {
      rest.push(arg);
    }
  }
  const [command, ...extra] = rest;
  if (!command) throw new UsageError('the following arguments are required: command');
  if (!Object.hasOwn(COMMANDS, command)) throw new UsageError(`invalid command: '${command}'`);
  const needsPath = ['lint', 'trace', 'summary'].includes(command);
  if (needsPath && extra.length === 0) throw new UsageError('the following arguments are required: path');
  if (extra.length > (needsPath ? 1 : 0)) throw new UsageError(`unrecognized arguments: ${extra.slice(needsPath ? 1 : 0).join(' ')}`);
  if (command === 'sample-data' && opts.out === null) throw new UsageError('the following arguments are required: --out');
  return { command, path: extra[0], ...opts };
}

function load(inputPath, policyFile) {
  const model = loadPath(inputPath);
  const policy = loadPolicy(policyFile || defaultPolicyPath(inputPath));
  return { model, policy };
}

const print = (out, text) => out.push(text);

function cmdLint(args, out) {
  const { model, policy } = load(args.path, args.policy);
  const found = rules.lint(model, policy);
  print(out, report.findings(found, args.format, countsLine(model)));
  return found.some((f) => f.severity === 'ERROR') ? 1 : 0;
}

function cmdTrace(args, out) {
  const { model, policy } = load(args.path, args.policy);
  print(out, report.table(rules.TRACE_COLUMNS, rules.trace(model, policy), args.format));
  return 0;
}

function cmdSummary(args, out) {
  const { model, policy } = load(args.path, args.policy);
  print(out, report.summary(rules.summary(model, policy), args.format));
  return 0;
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to);
    else fs.copyFileSync(from, to);
  }
}

function cmdSampleData(args, out) {
  copyDir(SAMPLES, args.out);
  print(out, `wrote sample files to ${args.out}`);
  return 0;
}

// Lint the sample, print the summary and the first trace rows. Exit 0 always.
function cmdDemo(args, out) {
  const { model, policy } = load(path.join(SAMPLES, 'demo-warmer'), args.policy);
  print(out, report.findings(rules.lint(model, policy), 'text', countsLine(model)));
  print(out, '');
  print(out, report.summary(rules.summary(model, policy), 'text'));
  print(out, '');
  const rows = rules.trace(model, policy);
  print(out, `Trace (first ${DEMO_TRACE_ROWS} of ${rows.length} rows)`);
  print(out, report.table(rules.TRACE_COLUMNS, rows.slice(0, DEMO_TRACE_ROWS), 'text'));
  return 0;
}

const COMMANDS = {
  lint: cmdLint,
  trace: cmdTrace,
  summary: cmdSummary,
  'sample-data': cmdSampleData,
  demo: cmdDemo,
};

// Run the CLI. Return { code, stdout, stderr } so tests can call it directly.
function run(argv) {
  const out = [];
  try {
    const args = parseArgs(argv);
    if (args.help) return { code: 0, stdout: USAGE + '\n', stderr: '' };
    const code = COMMANDS[args.command](args, out);
    return { code, stdout: out.map((l) => l + '\n').join(''), stderr: '' };
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    return { code: 2, stdout: '', stderr: `rfl: error: ${err.message}\n` };
  }
}

module.exports = { run, parseArgs };
