'use strict';
// Load the risk file from four CSV tables or one JSON file into one model.
// The model maps a table name to a list of row objects. Every cell is a string,
// except the list fields, which are arrays of strings. Each row also has "_row",
// the 1-based data row number, so a finding can point to a row with no ID.

const fs = require('node:fs');
const path = require('node:path');
const { UsageError } = require('./errors');
const { parseCsv } = require('./csv');

const TABLES = ['hazards', 'controls', 'requirements', 'tests'];

const COLUMNS = {
  hazards: [
    'hazard_id', 'hazard', 'hazardous_situation', 'harm', 'severity', 'probability',
    'control_ids', 'residual_severity', 'residual_probability', 'benefit_risk_ref',
  ],
  controls: ['control_id', 'description', 'option', 'requirement_ids', 'implemented'],
  requirements: ['req_id', 'text', 'test_ids'],
  tests: ['test_id', 'title', 'result', 'date', 'report_ref'],
};

const ID_FIELD = {
  hazards: 'hazard_id',
  controls: 'control_id',
  requirements: 'req_id',
  tests: 'test_id',
};

const LIST_FIELDS = new Set(['control_ids', 'requirement_ids', 'test_ids']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Split a cell on ';', trim spaces, and drop empty parts.
function splitList(cell) {
  return cell.split(';').map((p) => p.trim()).filter((p) => p !== '');
}

function scalar(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Y' : 'N';
  return String(value).trim();
}

function list(value) {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.map(scalar).filter((v) => v !== '');
  return splitList(scalar(value));
}

// Check the columns of each row and convert the cells. Return the clean rows.
function normalizeRows(table, rows, source) {
  const expected = COLUMNS[table];
  return rows.map((row, i) => {
    const n = i + 1;
    if (!isObject(row)) throw new UsageError(`${source}: row ${n} is not an object`);
    const keys = Object.keys(row);
    const unknown = keys.filter((k) => !expected.includes(k));
    if (unknown.length) throw new UsageError(`${source}: unknown column(s): ${unknown.join(', ')}`);
    const missing = expected.filter((k) => !keys.includes(k));
    if (missing.length) throw new UsageError(`${source}: missing column(s): ${missing.join(', ')}`);
    const clean = { _row: n };
    for (const key of expected) clean[key] = LIST_FIELDS.has(key) ? list(row[key]) : scalar(row[key]);
    return clean;
  });
}

// Read text as UTF-8 and drop a BOM.
function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
}

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}

function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
}

// Read one CSV table. Handle a UTF-8 BOM and LF or CRLF line ends.
function readCsvTable(file, table) {
  if (!isFile(file)) throw new UsageError(`missing file: ${file}`);
  const records = parseCsv(readText(file));
  if (records.length === 0) throw new UsageError(`${file}: file is empty`);
  const header = records[0].map((h) => h.trim());
  const unknown = header.filter((h) => !COLUMNS[table].includes(h));
  if (unknown.length) throw new UsageError(`${file}: unknown column(s): ${unknown.join(', ')}`);
  const missing = COLUMNS[table].filter((c) => !header.includes(c));
  if (missing.length) throw new UsageError(`${file}: missing column(s): ${missing.join(', ')}`);
  const rows = [];
  records.slice(1).forEach((cells, i) => {
    if (!cells.some((c) => c.trim() !== '')) return; // skip blank lines
    if (cells.length > header.length) {
      throw new UsageError(`${file}: line ${i + 2} has more cells than the header`);
    }
    const row = {};
    header.forEach((h, k) => { row[h] = k < cells.length ? cells[k] : ''; });
    rows.push(row);
  });
  return normalizeRows(table, rows, String(file));
}

function loadFolder(folder) {
  const model = {};
  for (const t of TABLES) model[t] = readCsvTable(path.join(folder, `${t}.csv`), t);
  return model;
}

// Build a model from an object with the four table lists (the JSON form).
function fromObject(data, source = 'input') {
  if (!isObject(data)) throw new UsageError(`${source}: top level must be a JSON object`);
  const unknown = Object.keys(data).filter((k) => !TABLES.includes(k));
  if (unknown.length) throw new UsageError(`${source}: unknown table(s): ${unknown.join(', ')}`);
  const model = {};
  for (const table of TABLES) {
    const rows = data[table];
    if (!Array.isArray(rows)) throw new UsageError(`${source}: '${table}' must be a list`);
    model[table] = normalizeRows(table, rows, `${source}:${table}`);
  }
  return model;
}

function loadJson(file) {
  let data;
  try {
    data = JSON.parse(readText(file));
  } catch (err) {
    throw new UsageError(`cannot read ${file}: ${err.message}`);
  }
  return fromObject(data, String(file));
}

// Load a folder of CSV files or one .json file.
function loadPath(p) {
  if (isDir(p)) return loadFolder(p);
  if (isFile(p) && path.extname(p).toLowerCase() === '.json') return loadJson(p);
  if (!fs.existsSync(p)) throw new UsageError(`path not found: ${p}`);
  throw new UsageError(`${p}: give a folder with the four CSV files or one .json file`);
}

// Return the ID of a row, or 'row N' when the ID cell is empty.
function rowId(table, row) {
  return row[ID_FIELD[table]] || `row ${row._row}`;
}

// One line that counts the rows of each table.
function countsLine(model) {
  return 'Risk file: ' + TABLES.map((t) => `${model[t].length} ${t}`).join(', ');
}

module.exports = {
  TABLES, COLUMNS, ID_FIELD, loadPath, loadFolder, loadJson, fromObject, rowId, countsLine, readText, isFile,
};
