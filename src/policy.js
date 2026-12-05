'use strict';
// Risk policy: severity and probability levels plus the acceptability matrix.
// The policy belongs to the user. The tool never invents one and never multiplies
// severity by probability. A region comes only from a matrix lookup.

const fs = require('node:fs');
const path = require('node:path');
const { UsageError } = require('./errors');
const { readText, isFile } = require('./model');

const REGIONS = 'ARU';

class Policy {
  constructor(severityLevels, probabilityLevels, matrix) {
    this.severityLevels = severityLevels;
    this.probabilityLevels = probabilityLevels;
    this.matrix = matrix;
  }

  // Region for severity s and probability p: matrix[s-1][p-1].
  region(severity, probability) {
    if (!(severity >= 1 && severity <= this.severityLevels)) {
      throw new RangeError(`severity ${severity} out of range 1..${this.severityLevels}`);
    }
    if (!(probability >= 1 && probability <= this.probabilityLevels)) {
      throw new RangeError(`probability ${probability} out of range 1..${this.probabilityLevels}`);
    }
    return this.matrix[severity - 1][probability - 1];
  }
}

function level(data, key) {
  const value = data[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new UsageError(`policy: '${key}' must be an integer of 1 or more`);
  }
  return value;
}

// Validate a policy object and return a Policy. Throw UsageError when it is bad.
function parsePolicy(data) {
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new UsageError('policy: top level must be a JSON object');
  }
  const sev = level(data, 'severity_levels');
  const prob = level(data, 'probability_levels');
  const matrix = data.matrix;
  if (!Array.isArray(matrix) || !matrix.every((row) => typeof row === 'string')) {
    throw new UsageError("policy: 'matrix' must be a list of strings");
  }
  if (matrix.length !== sev) {
    throw new UsageError(`policy: matrix has ${matrix.length} rows, severity_levels is ${sev}`);
  }
  matrix.forEach((row, i) => {
    if (row.length !== prob) {
      throw new UsageError(`policy: matrix row ${i + 1} has ${row.length} cells, probability_levels is ${prob}`);
    }
    const bad = [...new Set(row)].filter((ch) => !REGIONS.includes(ch)).sort().join('');
    if (bad) throw new UsageError(`policy: matrix row ${i + 1} has letter(s) ${bad}; use only A, R, U`);
  });
  return new Policy(sev, prob, [...matrix]);
}

// Read and validate a policy file.
function loadPolicy(file) {
  if (!isFile(file)) throw new UsageError(`policy file not found: ${file}`);
  let data;
  try {
    data = JSON.parse(readText(file));
  } catch (err) {
    throw new UsageError(`policy: cannot read ${file}: ${err.message}`);
  }
  return parsePolicy(data);
}

// Default policy: policy.json in the input folder, or next to the JSON input file.
function defaultPolicyPath(inputPath) {
  const isDir = fs.existsSync(inputPath) && fs.statSync(inputPath).isDirectory();
  return path.join(isDir ? inputPath : path.dirname(inputPath), 'policy.json');
}

module.exports = { Policy, parsePolicy, loadPolicy, defaultPolicyPath, REGIONS };
