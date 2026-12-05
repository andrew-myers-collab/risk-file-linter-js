'use strict';
// Render findings, trace rows, and the summary as text, JSON, CSV, or Markdown.

const { writeCsv } = require('./csv');
const { OPTIONS, countSeverities } = require('./rules');

const FINDING_COLUMNS = ['table', 'id', 'rule', 'severity', 'message'];

// JSON with 2-space indent and ASCII only, so the output matches the original.
function toJson(value) {
  return JSON.stringify(value, null, 2).replace(
    /[\u0080-￿]/g,
    (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'),
  );
}

const mdCell = (value) => String(value).replace(/\|/g, '\\|');

function markdown(columns, rows) {
  const lines = [`| ${columns.join(' | ')} |`, '|' + '---|'.repeat(columns.length)];
  for (const row of rows) lines.push(`| ${columns.map((c) => mdCell(row[c])).join(' | ')} |`);
  return lines.join('\n');
}

function aligned(columns, rows) {
  const widths = columns.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  const line = (cells) => cells.map((cell, i) => cell.padEnd(widths[i])).join('  ').trimEnd();
  return [line(columns), ...rows.map((r) => line(columns.map((c) => String(r[c]))))].join('\n');
}

// Render a list of row objects in one of the four formats.
function table(columns, rows, fmt) {
  if (fmt === 'json') return toJson(rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c]]))));
  if (fmt === 'csv') return writeCsv(columns, rows);
  if (fmt === 'md') return markdown(columns, rows);
  return aligned(columns, rows);
}

// Text line: <table>:<id>: <RULE> <SEVERITY> <message>.
const findingLine = (f) => `${f.table}:${f.id}: ${f.rule} ${f.severity} ${f.message}`;

// Render lint findings.
function findings(items, fmt, header) {
  const counts = countSeverities(items);
  if (fmt === 'json') return toJson({ findings: items, summary: counts });
  if (fmt === 'csv') return writeCsv(FINDING_COLUMNS, items);
  if (fmt === 'md') return markdown(FINDING_COLUMNS, items);
  const lines = header ? [header] : [];
  lines.push(...items.map(findingLine));
  lines.push(`${counts.ERROR} ERROR, ${counts.WARN} WARN, ${counts.INFO} INFO`);
  return lines.join('\n');
}

// Render the region and option counts.
function summary(data, fmt) {
  if (fmt === 'json') return toJson(data);
  const rows = ['initial', 'residual'].map((name) => ({ count: name, ...data[name] }));
  const opts = OPTIONS.map((o) => ({ option: o, controls: data.options[o] }));
  if (fmt === 'csv') {
    // One long table: group, key, count.
    const lines = ['group,key,count'];
    for (const group of ['initial', 'residual', 'options']) {
      for (const [k, v] of Object.entries(data[group])) lines.push(`${group},${k},${v}`);
    }
    return lines.join('\n');
  }
  if (fmt === 'md') {
    return markdown(['count', 'A', 'R', 'U'], rows) + '\n\n' + markdown(['option', 'controls'], opts);
  }
  const lines = ['Regions'.padEnd(8) + [...'ARU'].map((r) => r.padStart(4)).join('')];
  for (const r of rows) lines.push(r.count.padEnd(8) + [...'ARU'].map((k) => String(r[k]).padStart(4)).join(''));
  lines.push('');
  lines.push('Controls by option');
  for (const o of opts) lines.push(o.option.padEnd(12) + String(o.controls).padStart(4));
  return lines.join('\n');
}

module.exports = { table, findings, summary, toJson };
